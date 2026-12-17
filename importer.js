// Importação de leads: lê conversas exportadas do WhatsApp (.zip ou .txt) e contatos (.vcf).
// Tudo acontece no aparelho: o texto das conversas não é enviado para lugar nenhum.
import { uid, iso, today, addD, norm, maskPhone } from './lib.js';

const INVIS = /[‎‏‪-‮⁦-⁩﻿]/g;
const clean = (t) => String(t || '').replace(INVIS, '').replace(/[  ]/g, ' ');

// ---------------------------------------------------------------- ZIP
// Leitor mínimo de .zip: só abre o arquivo de texto da conversa, sem carregar fotos e áudios.
const u16 = (v, o) => v.getUint16(o, true);
const u32 = (v, o) => v.getUint32(o, true);
const slice = async (file, a, b) => new DataView(await file.slice(a, b).arrayBuffer());

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Atualize o iPhone para abrir arquivos .zip (iOS 16.4 ou mais novo).');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function zipEntries(file) {
  const size = file.size;
  const tailLen = Math.min(size, 65557);
  const tail = await slice(file, size - tailLen, size);
  let eocd = -1;
  for (let i = tailLen - 22; i >= 0; i--) { if (u32(tail, i) === 0x06054b50) { eocd = i; break; } }
  if (eocd < 0) throw new Error('não é um .zip válido');
  const count = u16(tail, eocd + 10);
  const cdSize = u32(tail, eocd + 12);
  const cdOff = u32(tail, eocd + 16);
  if (cdOff === 0xffffffff) throw new Error('arquivo grande demais: exporte a conversa "Sem mídia"');
  const cd = await slice(file, cdOff, cdOff + cdSize);
  const dec = new TextDecoder();
  const out = [];
  let p = 0;
  for (let i = 0; i < count && p + 46 <= cd.byteLength; i++) {
    if (u32(cd, p) !== 0x02014b50) break;
    const method = u16(cd, p + 10), csize = u32(cd, p + 20), nlen = u16(cd, p + 28), xlen = u16(cd, p + 30), clen = u16(cd, p + 32), off = u32(cd, p + 42);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nlen));
    out.push({ name, method, csize, off });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

export async function zipReadText(file, entry) {
  const lh = await slice(file, entry.off, entry.off + 30);
  if (u32(lh, 0) !== 0x04034b50) throw new Error('.zip danificado');
  const start = entry.off + 30 + u16(lh, 26) + u16(lh, 28);
  const raw = new Uint8Array(await file.slice(start, start + entry.csize).arrayBuffer());
  const bytes = entry.method === 0 ? raw : entry.method === 8 ? await inflateRaw(raw) : null;
  if (!bytes) throw new Error('formato de .zip não suportado');
  return new TextDecoder().decode(bytes);
}

// ---------------------------------------------------------------- telefone
// Guarda só os números, sem o 55 do Brasil. Estrangeiros ficam com +.
export function cleanPhone(t) {
  const s = clean(t).trim();
  let d = s.replace(/\D/g, '');
  if (!d) return '';
  const intl = s.startsWith('+') || d.startsWith('00');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2);
  else if (intl) return '+' + d; // número de outro país
  else if ((d.length === 13 || d.length === 14) && d.startsWith('0')) d = d.slice(3); // 0 + operadora + DDD + número
  else if ((d.length === 11 || d.length === 12) && d.startsWith('0')) d = d.slice(1); // 0 + DDD + número
  if (d.length === 10 || d.length === 11) return maskPhone(d);
  if (d.length === 8 || d.length === 9) return d.length === 9 ? d.slice(0, 5) + '-' + d.slice(5) : d.slice(0, 4) + '-' + d.slice(4);
  return '+' + d;
}
export const phoneKey = (t) => String(t || '').replace(/\D/g, '').slice(-8);
const looksPhone = (t) => /^[+\d][\d\s().-]{6,}$/.test(clean(t).trim()) && clean(t).replace(/\D/g, '').length >= 8;

// ---------------------------------------------------------------- conversa
// iPhone:  [07/12/2026, 10:12:18] Maria: oi
// Android: 07/12/2026 10:12 - Maria: oi
const LINE = /^\[?(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([AaPp])\.?\s*[Mm]\.?)?\]?\s*(?:-\s+)?(.*)$/;
const SYSTEM = /(criptografia de ponta a ponta|end-to-end encrypted|protegidas com a criptografia|mudou o código de segurança|security code changed|esta empresa (usa|está usando)|this business (uses|is using)|mensagens temporárias|disappearing messages|você bloqueou este contato|you blocked this contact|você desbloqueou este contato|you unblocked this contact|chamada de voz perdida|missed voice call|chamada de vídeo perdida|missed video call)/i;
const MEDIA = /^(<?(mídia oculta|media omitted|arquivo de mídia oculto)>?|(imagem|áudio|vídeo|figurinha|gif|documento|image|audio|video|sticker|document) ocult[ao]|(image|audio|video|sticker|gif|document) omitted|<anexado:.*>|<attached:.*>|.*\(arquivo anexado\)|.*\(file attached\))$/i;

export function parseChat(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const msgs = [];
  const raw = [];
  for (const line0 of lines) {
    const line = clean(line0);
    const m = LINE.exec(line);
    if (m) {
      raw.push({ a: +m[1], b: +m[2], y: +m[3], h: +m[4], mi: +m[5], ap: m[6], rest: m[7] });
    } else if (raw.length && line.trim()) {
      raw[raw.length - 1].rest += '\n' + line;
    }
  }
  // dia/mês ou mês/dia? No Brasil é dia/mês; só troca se a data não fizer sentido.
  const mdy = !raw.some((r) => r.a > 12) && raw.some((r) => r.b > 12);
  for (const r of raw) {
    const i = r.rest.indexOf(': ');
    if (i <= 0) continue; // aviso do sistema sem remetente
    const from = r.rest.slice(0, i).trim().replace(/^~\s*/, '');
    const body = r.rest.slice(i + 2).trim();
    if (!from || from.length > 60) continue;
    let h = r.h;
    if (r.ap) { const pm = /p/i.test(r.ap); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    const y = r.y < 100 ? 2000 + r.y : r.y;
    const d = mdy ? r.b : r.a, mo = mdy ? r.a : r.b;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    const day = iso(new Date(y, mo - 1, d));
    if (SYSTEM.test(body) && body.length < 200) continue;
    msgs.push({ day, time: String(h).padStart(2, '0') + ':' + String(r.mi).padStart(2, '0'), from, body, media: MEDIA.test(body) });
  }
  return msgs;
}

// Nome da conversa a partir do nome do arquivo exportado.
export function titleFromFile(name) {
  let t = clean(name).replace(/\.(zip|txt)$/i, '').replace(/\s*\(\d+\)$/, '').trim();
  t = t.replace(/^(whatsapp chat( with| com| -)?|conversa d[eo] whatsapp com|conversa do whatsapp -|chat de whatsapp con|chat whatsapp con)\s*[-–]?\s*/i, '').trim();
  if (/^_?chat$/i.test(t) || /^whatsapp/i.test(t)) return '';
  return t;
}

// ---------------------------------------------------------------- interesse
// Procura nos textos da cliente o serviço que ela quer. Usa os nomes da tabela de serviços.
const ALIASES = [
  [/alongamento|alongar|fibra|molde f|tips?\b|postiça/, ['alongamento']],
  [/manuten[cç][aã]o|manter o gel|refazer o gel/, ['manutenção']],
  [/esmalta[cç][aã]o em gel|esmalte em gel|gel na natural|banho de gel|blindagem/, ['esmaltação em gel', 'gel']],
  [/spa dos p[eé]s|spa d[eo]s? p[eé]|plastica dos p[eé]s|hidrata[cç][aã]o (dos|nos) p[eé]s/, ['spa']],
  [/p[eé] e m[aã]o|m[aã]o e p[eé]|m[aã]os e p[eé]s|p[eé]s e m[aã]os/, ['pé e mão', 'mão e pé']],
  [/\bp[eé]s?\b/, ['pé']],
  [/\bm[aã]os?\b|unhas da m[aã]o/, ['mão']]
];
const INTENT = /(quanto|valor|pre[cç]o|horário|horario|hor[aá]rio|agenda|vaga|marcar|agendar|fazer|queria|quero|gostaria|tem como|disponível|disponivel|amanh[aã]|hoje|sábado|sabado|semana)/i;

export function guessInterest(texts, services) {
  if (!services || !services.length) return '';
  const svc = services.map((s) => ({ name: s.name, n: norm(s.name) }));
  const score = new Map();
  const add = (name, pts) => score.set(name, (score.get(name) || 0) + pts);
  for (const t of texts) {
    const nt = norm(t);
    if (!nt) continue;
    const bonus = INTENT.test(t) ? 2 : 1;
    // 1) nome exato do serviço
    let hit = false;
    for (const s of svc) { if (s.n.length > 2 && nt.includes(s.n)) { add(s.name, (3 + s.n.length / 10) * bonus); hit = true; } }
    if (hit) continue;
    // 2) apelidos comuns
    for (const [re, keys] of ALIASES) {
      if (!re.test(nt)) continue;
      const k = keys.map(norm);
      const s = svc.find((x) => k.some((kk) => x.n === kk)) || svc.find((x) => k.some((kk) => x.n.startsWith(kk))) || svc.find((x) => k.some((kk) => x.n.includes(kk)));
      if (s) { add(s.name, 2 * bonus); break; }
    }
  }
  let best = '', bs = 0;
  for (const [k, v] of score) if (v > bs) { best = k; bs = v; }
  return best;
}

// ---------------------------------------------------------------- vCard
export function parseVcf(text) {
  const unfolded = String(text || '').replace(/\r\n?/g, '\n').replace(/=\n/g, '').replace(/\n[ \t]/g, '');
  const cards = [];
  for (const block of unfolded.split(/BEGIN:VCARD/i).slice(1)) {
    let fn = '', n = '', tels = [];
    for (const line of block.split('\n')) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      const key = line.slice(0, i).toUpperCase();
      let val = line.slice(i + 1).trim();
      if (/QUOTED-PRINTABLE/.test(key)) val = qp(val);
      const base = key.split(';')[0].replace(/^ITEM\d+\./, '');
      if (base === 'FN') fn = unesc(val);
      else if (base === 'N') n = unesc(val.split(';').slice(0, 2).reverse().filter(Boolean).join(' '));
      else if (base === 'TEL') tels.push({ v: val, cell: /CELL|IPHONE|MOBILE|WHATSAPP/.test(key) });
    }
    const name = (fn || n).trim();
    const tel = (tels.find((t) => t.cell) || tels[0] || {}).v || '';
    if (name || tel) cards.push({ name, phone: cleanPhone(tel) });
  }
  return cards;
}
const unesc = (v) => v.replace(/\\,/g, ',').replace(/\;/g, ';').replace(/\\n/gi, ' ').trim();
function qp(v) {
  const bytes = [];
  for (let i = 0; i < v.length; i++) {
    if (v[i] === '=' && /^[0-9A-F]{2}$/i.test(v.substr(i + 1, 2))) { bytes.push(parseInt(v.substr(i + 1, 2), 16)); i += 2; }
    else bytes.push(v.charCodeAt(i));
  }
  try { return new TextDecoder().decode(new Uint8Array(bytes)); } catch (e) { return v; }
}

// ---------------------------------------------------------------- leitura dos arquivos
// Devolve { chats: [{title, msgs, file}], contacts: [{name, phone}], errors: [texto] }
export async function readFiles(files) {
  const chats = [], contacts = [], errors = [];
  for (const f of files) {
    const lower = f.name.toLowerCase();
    try {
      if (lower.endsWith('.vcf')) { contacts.push(...parseVcf(await f.text())); continue; }
      if (lower.endsWith('.zip')) {
        const entries = await zipEntries(f);
        const txt = entries.find((e) => /(^|\/)_chat\.txt$/i.test(e.name)) || entries.find((e) => /\.txt$/i.test(e.name) && !/(^|\/)__MACOSX/.test(e.name));
        const vcfs = entries.filter((e) => /\.vcf$/i.test(e.name) && !/(^|\/)__MACOSX/.test(e.name));
        if (!txt && !vcfs.length) { errors.push(f.name + ': não achei a conversa dentro do .zip'); continue; }
        if (txt) {
          const title = titleFromFile(f.name) || titleFromFile(txt.name.split('/').pop());
          chats.push({ title, msgs: parseChat(await zipReadText(f, txt)), file: f.name });
        } else {
          for (const e of vcfs) contacts.push(...parseVcf(await zipReadText(f, e)));
        }
        continue;
      }
      // .txt (ou arquivo sem extensão): conversa
      const text = await f.text();
      if (/BEGIN:VCARD/i.test(text.slice(0, 200))) { contacts.push(...parseVcf(text)); continue; }
      const msgs = parseChat(text);
      if (!msgs.length) { errors.push(f.name + ': não parece uma conversa do WhatsApp'); continue; }
      chats.push({ title: titleFromFile(f.name), msgs, file: f.name });
    } catch (e) {
      errors.push(f.name + ': ' + (e.message || 'não consegui abrir'));
    }
  }
  return { chats, contacts, errors };
}

// ---------------------------------------------------------------- quem é você
// O nome que aparece em várias conversas (ou o que não é o nome da conversa) é o da manicure.
export function guessOwner(chats, saved) {
  const senders = chats.map((c) => [...new Set(c.msgs.map((m) => m.from))]);
  const all = new Set(senders.flat());
  if (saved && all.has(saved)) return saved;
  const freq = new Map();
  senders.forEach((s) => s.forEach((n) => freq.set(n, (freq.get(n) || 0) + 1)));
  const multi = [...freq].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]);
  if (chats.length >= 2 && multi.length && (multi.length === 1 || multi[0][1] > multi[1][1])) return multi[0][0];
  for (let i = 0; i < chats.length; i++) {
    const t = norm(chats[i].title);
    if (!t || senders[i].length !== 2) continue;
    const other = senders[i].filter((n) => norm(n) !== t && phoneKey(n) !== phoneKey(chats[i].title));
    if (other.length === 1) return other[0];
  }
  return '';
}

// ---------------------------------------------------------------- montar a lista
// Junta conversas e contatos, cruza com leads e clientes que já existem.
export function buildCandidates({ chats, contacts }, data, owner) {
  const T = today();
  const services = data.services || [];
  const byPhone = new Map(), byName = new Map();
  const index = (kind, x) => {
    const pk = phoneKey(x.phone);
    if (pk.length === 8) byPhone.set(pk, { kind, x });
    const nk = norm((x.name || '').trim());
    if (nk && !byName.has(nk)) byName.set(nk, { kind, x });
  };
  (data.leads || []).forEach((l) => index(l.stage === 2 ? 'client' : 'lead', l));
  (data.clients || []).forEach((c) => index('client', c));
  const contactByName = new Map();
  contacts.forEach((c) => { const k = norm(c.name); if (k && c.phone && !contactByName.has(k)) contactByName.set(k, c); });

  const out = [];
  const seen = new Map(); // evita a mesma pessoa duas vezes no mesmo lote
  const find = (name, phone) => {
    const pk = phoneKey(phone);
    if (pk.length === 8 && byPhone.has(pk)) return byPhone.get(pk);
    const nk = norm(name);
    const hit = nk && byName.get(nk);
    if (hit && (!phone || !hit.x.phone || phoneKey(hit.x.phone) === pk)) return hit;
    return null;
  };

  for (const chat of chats) {
    const people = [...new Set(chat.msgs.map((m) => m.from))].filter((n) => n !== owner);
    if (people.length > 1) { out.push({ id: uid(), skip: 'grupo', name: chat.title || people.slice(0, 2).join(', '), file: chat.file }); continue; }
    let who = people[0] || '';
    if (!who && !chat.title) continue;
    const titleIsPhone = looksPhone(chat.title);
    const whoIsPhone = looksPhone(who);
    let name = (chat.title && !titleIsPhone) ? chat.title : (!whoIsPhone && who) ? who : '';
    let phone = whoIsPhone ? cleanPhone(who) : titleIsPhone ? cleanPhone(chat.title) : '';
    if (!phone && name) { const c = contactByName.get(norm(name)); if (c) phone = c.phone; }
    if (!name) name = phone ? 'Contato ' + phone : 'Contato do WhatsApp';
    const theirs = chat.msgs.filter((m) => m.from !== owner);
    const mine = chat.msgs.filter((m) => m.from === owner);
    const texts = theirs.filter((m) => !m.media).map((m) => m.body);
    const firstDay = chat.msgs.length ? chat.msgs[0].day : T;
    const last = chat.msgs[chat.msgs.length - 1];
    const lastTheirs = [...theirs].reverse().find((m) => !m.media);
    const waiting = !!(last && last.from !== owner && owner);
    const interest = guessInterest(texts.length ? texts : mine.filter((m) => !m.media).map((m) => m.body), services);
    const snippet = lastTheirs ? lastTheirs.body.replace(/\s+/g, ' ').slice(0, 90) : '';
    const c = {
      id: uid(), name, phone, interest, createdAt: firstDay > T ? T : firstDay, lastDay: last ? last.day : firstDay,
      waiting, count: chat.msgs.length, snippet, file: chat.file,
      note: snippet ? 'WhatsApp ' + dmY(lastTheirs.day) + ': "' + snippet + (lastTheirs.body.length > 90 ? '…' : '') + '"' : ''
    };
    attach(c);
  }
  for (const ct of contacts) {
    if (!ct.name && !ct.phone) continue;
    const pk = phoneKey(ct.phone);
    const dupe = (pk.length === 8 && seen.has('p' + pk)) || (ct.name && seen.has('n' + norm(ct.name)));
    if (dupe) continue;
    attach({ id: uid(), name: ct.name || 'Contato ' + ct.phone, phone: ct.phone, interest: '', createdAt: T, lastDay: '', waiting: false, count: 0, snippet: '', note: '', fromVcf: true });
  }
  function attach(c) {
    const pk = phoneKey(c.phone);
    const prevKey = (pk.length === 8 && seen.has('p' + pk)) ? 'p' + pk : seen.has('n' + norm(c.name)) ? 'n' + norm(c.name) : null;
    if (prevKey) { // mesma pessoa em dois arquivos: fica a conversa mais recente
      const prev = seen.get(prevKey);
      if ((c.lastDay || '') > (prev.lastDay || '')) Object.assign(prev, { ...c, id: prev.id, createdAt: prev.createdAt < c.createdAt ? prev.createdAt : c.createdAt, phone: c.phone || prev.phone, interest: c.interest || prev.interest });
      else { prev.phone = prev.phone || c.phone; prev.interest = prev.interest || c.interest; }
      return;
    }
    const ex = find(c.name, c.phone);
    if (ex) { c.exists = ex.kind; c.existingId = ex.x.id; c.existingName = ex.x.name; }
    c.on = !c.fromVcf && ex?.kind !== 'client';
    out.push(c);
    if (pk.length === 8) seen.set('p' + pk, c);
    seen.set('n' + norm(c.name), c);
  }
  return out;
}
const dmY = (x) => x.slice(8, 10) + '/' + x.slice(5, 7);

// ---------------------------------------------------------------- gravar
// Cria leads novos e completa os que já existem (sem apagar nada que a manicure escreveu).
export function applyImport(n, cands, batch) {
  const T = today();
  let created = 0, updated = 0;
  for (const c of cands) {
    if (!c.on || c.skip) continue;
    // só quem mandou a última mensagem (está esperando resposta) entra em "Retornar hoje";
    // conversa recente (até 30 dias) fica para daqui a 3 dias; conversa antiga e contato do .vcf ficam sem data
    // (assim uma importação grande não enche o Início de "retornar hoje" três dias depois)
    const ret = c.waiting ? T : c.lastDay && c.lastDay >= addD(T, -30) ? addD(T, 3) : '';
    if (c.exists === 'lead') {
      const l = n.leads.find((x) => x.id === c.existingId);
      if (!l) continue;
      if (!l.phone && c.phone) l.phone = c.phone;
      if (!l.interest && c.interest) l.interest = c.interest;
      if (c.note && !(l.note || '').includes(c.note)) l.note = l.note ? l.note + '\n' + c.note : c.note;
      if (c.lastDay) l.lastMsg = c.lastDay;
      if (c.waiting && l.stage === 0) l.ret = T;
      updated++;
      continue;
    }
    if (c.exists === 'client') continue;
    n.leads.unshift({
      id: uid(), name: c.name, phone: c.phone || '', handle: '', origin: 'WhatsApp', interest: c.interest || '', bday: '',
      note: c.note || '', stage: 0, createdAt: c.createdAt || T, ret, lastMsg: c.lastDay || '', imported: batch
    });
    created++;
  }
  return { created, updated };
}
