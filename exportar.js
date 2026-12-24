// Backup em planilha: clientes e caixa num arquivo .xlsx, montado no próprio aparelho (nada sai para a internet).
// Um .xlsx é um .zip com alguns XML dentro; aqui ele é escrito direto, sem biblioteca.
import { MONTHS, iso, today, ddmm, money, num, apptName, clientProfiles, moneyIn, sumIn } from './lib.js';

const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const fullDate = (d) => ddmm(d) + '/' + d.slice(0, 4);

// ---------- o que vai em cada aba ----------
// Forma de pagamento; quando dividiu, mostra quanto foi em cada uma
function payText(pays) {
  const l = (pays || []).filter((p) => p.method);
  return l.length > 1 ? l.map((p) => p.method + ' ' + money(p.amount)).join(' + ') : l.length ? l[0].method : '';
}

function receivedRow(data, x) {
  if (x.type === 'kept') return [x.day, x.c.name, (x.c.services || []).join(' + '), (x.c.deposit || {}).method || 'Pix', x.amount, 'Sinal que ficou: ' + (x.c.reason === 'faltou' ? 'faltou' : 'desmarcou') + ' o horário de ' + fullDate(x.c.day)];
  const services = (x.a.services || []).join(' + ');
  if (x.type === 'dep') return [x.day, apptName(data, x.a), services, x.a.deposit.method || 'Pix', x.amount, 'Sinal do horário de ' + fullDate(x.a.day)];
  return [x.day, apptName(data, x.a), services, payText((x.a.pays || []).filter((p) => !(x.lessDep && p.sinal))), x.amount, x.lessDep ? 'Sem o sinal de ' + money(x.lessDep) + ', que entrou antes' : ''];
}

// Todos os meses com algum movimento, do mais novo para o mais antigo
function activeMonths(data) {
  const set = new Set();
  const add = (d) => { if (d) set.add(d.slice(0, 7)); };
  const addAt = (t) => { if (t) add(iso(new Date(t))); };
  data.appts.forEach((a) => { add(a.day); addAt(a.paidAt); addAt((a.deposit || {}).at); });
  (data.cancels || []).forEach((c) => { add(c.day); addAt((c.deposit || {}).at); });
  data.purchases.forEach((p) => add(p.date));
  return [...set].sort().reverse();
}

export function buildSheets(data) {
  const byDay = (a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0);
  const received = [], summary = [];
  // mês a mês com a mesma conta do Caixa, para os totais baterem com a tela
  activeMonths(data).forEach((month) => {
    const entries = moneyIn(data, (d) => d.slice(0, 7) === month);
    const bought = data.purchases.filter((p) => p.date.slice(0, 7) === month);
    if (!entries.length && !bought.length) return;
    const total = sumIn(entries), spent = bought.reduce((t, p) => t + num(p.amount), 0);
    const [y, m] = month.split('-');
    summary.push([MONTHS[m - 1] + ' de ' + y, entries.filter((x) => x.type === 'appt').length, total, spent, total - spent]);
    received.push(...entries.map((x) => receivedRow(data, x)).sort(byDay));
  });
  const clients = clientProfiles(data).sort((a, b) => a.name.localeCompare(b.name)).map((c) => [
    c.name, c.phone, c.handle, c.bday, c.origin, c.badge, c.visits, c.none ? '' : c.history[0].date, c.spent, c.fav, c.refs || 0, c.pref, c.notes, (c.createdAt || '').slice(0, 10)
  ]);
  const spent = data.purchases.map((p) => [p.date, p.desc || p.cat, p.cat, p.store, p.method, num(p.amount)]).sort(byDay);
  // colunas: [título, largura, tipo]
  return [
    { name: 'Clientes', rows: clients, cols: [['Nome', 26], ['WhatsApp', 18], ['Instagram', 18], ['Aniversário', 13], ['Como conheceu', 16], ['Grupo', 11], ['Visitas', 10], ['Última visita', 14, 'date'], ['Total gasto', 14, 'money'], ['Serviço favorito', 22], ['Indicou', 10], ['Preferências', 32], ['Observações', 40], ['Cadastrada em', 15, 'date']] },
    { name: 'Recebido', rows: received, cols: [['Data', 13, 'date'], ['Cliente', 26], ['Serviço', 30], ['Forma de pagamento', 30], ['Valor', 14, 'money'], ['Observação', 44]] },
    { name: 'Gastos', rows: spent, cols: [['Data', 13, 'date'], ['O que comprou', 32], ['Tipo', 15], ['Loja', 22], ['Pagou com', 13], ['Valor', 14, 'money']] },
    { name: 'Resumo por mês', rows: summary, cols: [['Mês', 22], ['Atendimentos pagos', 20], ['Recebido', 14, 'money'], ['Gastos', 14, 'money'], ['Lucro', 14, 'money']] }
  ];
}

// ---------- .xlsx ----------
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';
// caracteres de controle não podem ir no XML (o Excel diria que o arquivo está corrompido)
const esc = (t) => String(t).slice(0, 32000)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = (i) => String.fromCharCode(65 + i); // até 26 colunas
// O Excel guarda datas como número de dias desde 30/12/1899
const serial = (d) => { const [y, m, day] = d.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, day) - Date.UTC(1899, 11, 30)) / 86400000); };
const STYLE = { text: 0, head: 1, date: 2, money: 3 };

function sheetXml({ cols, rows }, str) {
  const cell = (v, r, c, type) => {
    const ref = colName(c) + r;
    if (type === 'date' && isDay(v)) return `<c r="${ref}" s="${STYLE.date}"><v>${serial(v)}</v></c>`;
    if (typeof v === 'number') return `<c r="${ref}" s="${type === 'money' ? STYLE.money : STYLE.text}"><v>${Math.round(v * 100) / 100}</v></c>`;
    return v ? `<c r="${ref}" s="${type === 'head' ? STYLE.head : STYLE.text}" t="s"><v>${str(v)}</v></c>` : '';
  };
  const line = (vals, r, types) => `<row r="${r}">${vals.map((v, c) => cell(v, r, c, types[c])).join('')}</row>`;
  const last = colName(cols.length - 1) + (rows.length + 1);
  return HEAD + `<worksheet xmlns="${NS}"><dimension ref="A1:${last}"/>`
    + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    + `<cols>${cols.map(([, w], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${line(cols.map((c) => c[0]), 1, cols.map(() => 'head'))}${rows.map((v, i) => line(v, i + 2, cols.map((c) => c[2]))).join('')}</sheetData>`
    + `<autoFilter ref="A1:${last}"/></worksheet>`;
}

const STYLES = HEAD + `<styleSheet xmlns="${NS}">`
  + '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="&quot;R$&quot;\\ #,##0.00"/></numFmts>'
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFB23A64"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

export function buildXlsx(sheets) {
  const strings = new Map();
  let uses = 0;
  const str = (t) => { uses++; const k = esc(t); if (!strings.has(k)) strings.set(k, strings.size); return strings.get(k); };
  const pages = sheets.map((s) => sheetXml(s, str));
  const n = sheets.length;
  const rel = (id, type, target) => `<Relationship Id="rId${id}" Type="${REL}/${type}" Target="${target}"/>`;
  const part = (name, type) => `<Override PartName="/${name}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${type}+xml"/>`;
  return zip([
    ['[Content_Types].xml', HEAD + `<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
      + part('xl/workbook.xml', 'sheet.main') + pages.map((_, i) => part(`xl/worksheets/sheet${i + 1}.xml`, 'worksheet')).join('') + part('xl/styles.xml', 'styles') + part('xl/sharedStrings.xml', 'sharedStrings') + '</Types>'],
    ['_rels/.rels', HEAD + `<Relationships xmlns="${PKG}/relationships">${rel(1, 'officeDocument', 'xl/workbook.xml')}</Relationships>`],
    ['xl/workbook.xml', HEAD + `<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', HEAD + `<Relationships xmlns="${PKG}/relationships">${sheets.map((_, i) => rel(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)).join('')}${rel(n + 1, 'styles', 'styles.xml')}${rel(n + 2, 'sharedStrings', 'sharedStrings.xml')}</Relationships>`],
    ['xl/styles.xml', STYLES],
    ['xl/sharedStrings.xml', HEAD + `<sst xmlns="${NS}" count="${uses}" uniqueCount="${strings.size}">${[...strings.keys()].map((t) => `<si><t xml:space="preserve">${t}</t></si>`).join('')}</sst>`],
    ...pages.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, x])
  ]);
}

// ---------- .zip (sem compactar) ----------
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

function zip(files) {
  const enc = new TextEncoder();
  const u16 = (n) => [n & 255, (n >>> 8) & 255], u32 = (n) => [...u16(n & 0xFFFF), ...u16(n >>> 16)];
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [], index = [];
  let at = 0, indexSize = 0;
  files.forEach(([name, text]) => {
    const nm = enc.encode(name), body = enc.encode(text);
    const info = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(time), ...u16(date), ...u32(crc32(body)), ...u32(body.length), ...u32(body.length), ...u16(nm.length), ...u16(0)];
    const local = new Uint8Array([0x50, 0x4B, 3, 4, ...info, ...nm]);
    const central = new Uint8Array([0x50, 0x4B, 1, 2, ...u16(20), ...info, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(at), ...nm]);
    parts.push(local, body); index.push(central);
    at += local.length + body.length; indexSize += central.length;
  });
  const end = new Uint8Array([0x50, 0x4B, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(indexSize), ...u32(at), 0, 0]);
  return new Blob([...parts, ...index, end], { type: MIME });
}

// ---------- entregar o arquivo ----------
// No celular abre o "Compartilhar" do aparelho (Salvar em Arquivos, WhatsApp, e-mail...): no iPhone, com o app na tela
// de início, é o jeito que funciona. No computador, ou se o aparelho não aceitar, baixa o arquivo.
// Precisa ser chamado direto no toque: o iPhone recusa se houver espera antes do compartilhar.
// Devolve 'shared', 'downloaded' ou 'cancelled'.
export async function saveSheets(sheets, mobile) {
  const file = new File([buildXlsx(sheets)], 'clientes-e-caixa-' + today() + '.xlsx', { type: MIME });
  if (mobile && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; } // fechou sem escolher; outro erro: tenta baixar
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}
