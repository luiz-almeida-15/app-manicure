// Datas, dinheiro, WhatsApp e as regras que o app calcula sozinho.

export const WDS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WDL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const METHODS = ['Pix', 'Dinheiro', 'Débito', 'Crédito'];
export const ORIGINS = ['WhatsApp', 'Instagram', 'Indicação', 'Google', 'Outro'];
export const STAGES = [
  { label: 'Interessada', bg: 'var(--tint)', fg: 'var(--accent)' },
  { label: 'Agendou', bg: '#FDF0DC', fg: '#8A5300' },
  { label: 'Virou cliente', bg: '#E3F4EA', fg: '#0F6B3A' }
];
export const BADGES = { Sumida: ['#FDF0DC', '#8A5300'], VIP: ['var(--tint)', 'var(--accent)'], Fiel: ['#E3F4EA', '#0F6B3A'], Nova: ['#E6F0FA', '#1D4F91'], Voltou: ['#DDF1EF', '#0B6159'] };
export const GASTO_CATS = ['Material', 'Esmaltes', 'Descartáveis', 'Equipamento', 'Curso', 'Outros'];

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const pd = (x) => { const [y, m, d] = x.split('-').map(Number); return new Date(y, m - 1, d); };
export const iso = (dt) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
export const today = () => iso(new Date());
export const addD = (x, n) => { const dt = pd(x); dt.setDate(dt.getDate() + n); return iso(dt); };
export const diffD = (a, b) => Math.round((pd(a) - pd(b)) / 86400000);
export const dm = (x) => { const dt = pd(x); return dt.getDate() + '/' + (dt.getMonth() + 1); };
export const ddmm = (x) => { const dt = pd(x); return String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0'); };
export const dayLabel = (x) => WDL[pd(x).getDay()] + ', ' + dm(x);
export const longToday = () => { const d = new Date(); const w = WDL[d.getDay()]; return w[0].toUpperCase() + w.slice(1) + ', ' + d.getDate() + ' de ' + MONTHS[d.getMonth()]; };
export const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toT = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const first = (n) => (n || '').trim().split(' ')[0];
export const initials = (n) => (n || '?').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
export const norm = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function money(n) {
  const [i, d] = Math.abs(n || 0).toFixed(2).split('.');
  // valor redondo aparece sem ",00" (R$ 120); com centavos continua completo (R$ 186,50)
  return (n < 0 ? '-' : '') + 'R$ ' + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d === '00' ? '' : ',' + d);
}
export function num(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let t = String(v ?? '').replace(/[^\d.,-]/g, '').trim();
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // 1.500 = mil e quinhentos
  return parseFloat(t) || 0;
}
export const fmt2 = (n) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');

// Telefone brasileiro → link do WhatsApp. Número sem DDD (8 ou 9 dígitos) usa o DDD da manicure.
export function waNumber(phone, ddd) {
  let d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00') || String(phone).trim().startsWith('+')) return d.replace(/^00/, ''); // já tem o código do país
  if ((d.length === 8 || d.length === 9) && /^\d\d$/.test(ddd || '')) d = ddd + d;
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d;
}
// O DDD mais comum entre as clientes e leads (é o da manicure, quase sempre)
export function homeDDD(data) {
  const n = {};
  [...(data.clients || []), ...(data.leads || [])].forEach((x) => {
    const d = String(x.phone || '').replace(/\D/g, '');
    if ((d.length === 10 || d.length === 11) && !String(x.phone).trim().startsWith('+')) { const k = d.slice(0, 2); n[k] = (n[k] || 0) + 1; }
  });
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || '';
}
export const phoneKey = (t) => String(t || '').replace(/\D/g, '').slice(-8);
// Aviso embaixo do campo de WhatsApp
export function phoneHint(phone, ddd) {
  const d = String(phone || '').replace(/\D/g, '');
  if (!d || String(phone).trim().startsWith('+')) return '';
  if (d.length < 8) return 'Número incompleto.';
  if (d.length === 8 || d.length === 9) return ddd ? 'Sem DDD: o WhatsApp vai abrir com o seu DDD (' + ddd + ').' : 'Falta o DDD.';
  return '';
}
export function waLink(phone, text, ddd) {
  const n = waNumber(phone, ddd);
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
}
export function maskPhone(v) {
  const d = String(v || '').replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
  if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
  return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
}
// Aniversário válido (dd/mm que existe; 29/02 vale)
export function bdayOk(v) {
  if (!v) return true;
  const m = /^(\d{2})\/(\d{2})$/.exec(v); if (!m) return false;
  const d = +m[1], mo = +m[2];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
}
export function maskBday(v) {
  const d = String(v || '').replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
}

export const DEFAULT_SERVICES = [
  ['Mão', 35, 45], ['Pé', 35, 45], ['Pé e mão', 60, 60], ['Esmaltação em gel', 80, 60],
  ['Alongamento em gel', 120, 90], ['Manutenção do gel', 100, 90], ['Spa dos pés', 90, 90]
].map(([name, price, dur]) => ({ id: uid(), name, price, dur }));

// Lembrete de retorno: em quantos dias a cliente deve voltar depois de cada serviço (x.back; 0 = não lembrar).
// Enquanto a manicure não mexe no serviço, vale a sugestão pelo nome.
const BACK_HINT = { mao: 15, pe: 15, 'pe e mao': 15, 'esmaltacao em gel': 21, 'alongamento em gel': 15, 'manutencao do gel': 15, 'spa dos pes': 30 };
export const backDays = (x) => (x.back != null ? Number(x.back) || 0 : BACK_HINT[norm(x.name).trim()] || 0);
// O que ela volta para fazer (x.backTo = id de outro serviço). Alongamento volta para a manutenção, se ela existir na tabela.
export function backTarget(services, x) {
  const to = x.backTo != null ? services.find((y) => y.id === x.backTo)
    : norm(x.name).trim() === 'alongamento em gel' ? services.find((y) => norm(y.name).trim() === 'manutencao do gel') : null;
  return to || x;
}
// Retorno de uma cliente a partir do último atendimento dela (pago ou não). Com vários serviços, vale o que vence primeiro.
function nextBack(data, c, T) {
  const last = data.appts.filter((a) => a.clientId === c.id && (a.paid ? a.day <= T : a.day < T)).sort((a, b) => (a.day + a.time < b.day + b.time ? 1 : -1))[0];
  if (!last || (c.lastVisit && c.lastVisit > last.day)) return null;
  const svc = data.services.filter((x) => (last.services || []).includes(x.name) && backDays(x) > 0).sort((a, b) => backDays(a) - backDays(b))[0];
  if (!svc) return null;
  return { did: svc.name, service: backTarget(data.services, svc).name, every: backDays(svc), days: diffD(T, last.day), due: addD(last.day, backDays(svc)) };
}

export function emptyData(name) {
  return {
    v: 1,
    profile: { name: name || '' },
    settings: { deposit: { on: false, value: 20 }, start: '08:00', end: '19:00', servicesChecked: false, onboarded: false },
    services: DEFAULT_SERVICES.map((s) => ({ ...s, id: uid() })),
    clients: [], leads: [], appts: [], purchases: [], cancels: [], waits: []
  };
}

// Dia em que o atendimento entra no Recebido: o do atendimento (padrão) ou o do pagamento (Minha conta)
export function payDay(settings, a) {
  if ((settings || {}).paidBy === 'pay' && a.paidAt) return iso(new Date(a.paidAt));
  return a.day;
}

// Sinal que ela pagou e a manicure ficou ao cancelar (desmarcou/faltou): entra no Recebido.
// Conta no dia do horário (padrão) ou no dia em que o sinal foi pago (Minha conta > Dia do pagamento)
export const keptDay = (settings, c) => ((settings || {}).paidBy === 'pay' && (c.deposit || {}).at ? iso(new Date(c.deposit.at)) : c.day);
export const keptIn = (data, month) => (data.cancels || []).filter((c) => c.kept > 0 && keptDay(data.settings, c).slice(0, 7) === month);

// Todo dinheiro que entrou num período (inP = função que diz se um dia 'aaaa-mm-dd' está no período):
// atendimentos pagos, sinais e sinais que ela ficou ao cancelar.
// "Dia do atendimento": o atendimento entra inteiro no dia dele (sinal incluído).
// "Dia do pagamento": o sinal entra no dia em que foi pago e o resto no dia em que ela acertou.
export function moneyIn(data, inP) {
  const byPay = (data.settings || {}).paidBy === 'pay';
  const out = [];
  data.appts.forEach((a) => {
    const dep = byPay && a.deposit && a.deposit.at ? (a.deposit.amount || 0) : 0;
    if (dep) {
      const dd = iso(new Date(a.deposit.at));
      const pd0 = a.paid ? payDay(data.settings, a) : null;
      if (a.paid && inP(pd0) && inP(dd)) { out.push({ type: 'appt', a, amount: a.price || 0, day: pd0 }); return; }
      if (inP(dd)) out.push({ type: 'dep', a, amount: dep, day: dd });
      if (a.paid && inP(pd0)) out.push({ type: 'appt', a, amount: (a.price || 0) - dep, day: pd0, lessDep: dep });
    } else if (a.paid && inP(payDay(data.settings, a))) out.push({ type: 'appt', a, amount: a.price || 0, day: payDay(data.settings, a) });
  });
  (data.cancels || []).forEach((c) => { if (c.kept > 0 && inP(keptDay(data.settings, c))) out.push({ type: 'kept', c, amount: c.kept, day: keptDay(data.settings, c) }); });
  return out;
}
export const sumIn = (list) => list.reduce((t, x) => t + x.amount, 0);

export function apptName(data, a) {
  if (a.clientId) { const c = data.clients.find((x) => x.id === a.clientId); if (c) return c.name; }
  if (a.leadId) { const l = data.leads.find((x) => x.id === a.leadId); if (l) return l.name; }
  return a.name || 'Sem nome';
}
export function apptPhone(data, a) {
  if (a.clientId) { const c = data.clients.find((x) => x.id === a.clientId); if (c) return c.phone || ''; }
  if (a.leadId) { const l = data.leads.find((x) => x.id === a.leadId); if (l) return l.phone || ''; }
  return a.phone || '';
}

// Atendimentos não pagos de antes de um dia (ex.: semanas anteriores), do mais antigo para o mais novo
export const lateUnpaid = (data, before) => data.appts.filter((a) => !a.paid && a.day < before).sort((a, b) => (a.day + a.time < b.day + b.time ? -1 : 1));

// Horários livres num dia, considerando a duração e o expediente
export function freeTimes(data, day, len, ignoreId, all) {
  const busy = data.appts.filter((a) => a.day === day && a.id !== ignoreId).map((a) => [toMin(a.time), toMin(a.time) + (a.dur || 30)]);
  const start = toMin(data.settings.start || '08:00');
  const end = toMin(data.settings.end || '19:00');
  const out = [];
  let from = start;
  if (day === today() && !all) { const n = new Date(); from = Math.max(start, Math.ceil((n.getHours() * 60 + n.getMinutes()) / 30) * 30); }
  for (let m = from; m + len <= end; m += 30) {
    if (!busy.some(([b, e]) => m < e && m + len > b)) out.push(toT(m));
  }
  return out;
}

// Outro horário do mesmo dia que bate com este (horários sobrepostos)
export function clashOf(data, a) {
  const b = toMin(a.time), e = b + (a.dur || 30);
  return data.appts.find((x) => x.id !== a.id && x.day === a.day && b < toMin(x.time) + (x.dur || 30) && e > toMin(x.time)) || null;
}

// ---------- lista de espera ----------
// Cada espera: quem é (clientId, leadId ou só name/phone), services e quando pode. Três jeitos:
//   day + from/to = um dia só; days = { 2: { from, to } } dias da semana, cada um com o seu horário; nenhum dos dois = qualquer dia, com from/to.
// from = não chega antes disso; to = o atendimento tem que terminar até essa hora; vazio = sem limite.
// until = último dia que ainda serve (opcional).
export const waitDur = (data, w) => (w.services || []).reduce((t, n) => { const s = data.services.find((x) => x.name === n); return t + (s ? s.dur : 0); }, 0) || 30;
export const waitLast = (w) => w.day || w.until || ''; // depois desse dia não adianta mais chamar
export const waitGone = (w) => !!waitLast(w) && waitLast(w) < today();
const weekdays = (w) => Object.keys(w.days || {}).sort();
export const hoursText = (h) => (h.from && h.to ? 'das ' + h.from + ' às ' + h.to : h.from ? 'a partir das ' + h.from : h.to ? 'até as ' + h.to : '');
export function waitWhen(w) {
  const join = (d, h) => d + (hoursText(h) ? ' ' + hoursText(h) : '');
  if (w.day) return join(dayWord(w.day), w);
  const ds = weekdays(w);
  if (!ds.length) return join('qualquer dia', w);
  const same = ds.every((d) => hoursText(w.days[d]) === hoursText(w.days[ds[0]]));
  const list = (a) => a.join(', ').replace(/, ([^,]*)$/, ' e $1');
  return same ? join(list(ds.map((d) => WDL[d])), w.days[ds[0]]) : list(ds.map((d) => (hoursText(w.days[d]) ? join(WDL[d], w.days[d]) : WDL[d] + ' em qualquer horário')));
}
// Que horas ela caberia na vaga que abriu (slot = { day, time, dur }); '' se não serve.
// O atendimento dela inteiro tem que caber no horário que ela pode e no tempo livre em volta da vaga.
export function waitFit(data, w, slot) {
  if (slot.day < today() || (waitLast(w) && slot.day > waitLast(w)) || (w.day && w.day !== slot.day)) return '';
  const h = !w.day && weekdays(w).length ? w.days[pd(slot.day).getDay()] : w;
  if (!h) return '';
  const len = waitDur(data, w), b = toMin(slot.time), e = b + (slot.dur || 30);
  const n = new Date(), nowMin = slot.day === today() ? n.getHours() * 60 + n.getMinutes() : -1;
  const lastEnd = Math.max(e, toMin(data.settings.end || '19:00'));
  // além dos horários de meia em meia hora: a hora exata da vaga e a hora em que ela já pode
  const exact = [slot.time, h.from].filter((t) => t && toMin(t) >= b && toMin(t) > nowMin && toMin(t) + len <= lastEnd && !clashOf(data, { day: slot.day, time: t, dur: len }));
  return exact.concat(freeTimes(data, slot.day, len))
    .find((t) => { const m = toMin(t); return m < e && m + len > b && (!h.from || m >= toMin(h.from)) && (!h.to || m + len <= toMin(h.to)); }) || '';
}
// Quem está esperando e cabe na vaga (menos quem acabou de desmarcar), na ordem de chamar:
// 1) prazo acabando (até 7 dias depois da vaga), o mais perto primeiro; 2) Fiel e VIP; 3) outras clientes; 4) leads e pessoas novas.
// Empate: quem entrou primeiro na lista.
export function waitMatches(data, slot, except = {}) {
  const list = (data.waits || [])
    .filter((w) => !(except.clientId && w.clientId === except.clientId) && !(except.leadId && w.leadId === except.leadId))
    .map((w) => ({ w, time: waitFit(data, w, slot) })).filter((x) => x.time);
  if (!list.length) return list;
  const badge = Object.fromEntries(clientProfiles(data).map((c) => [c.id, c.badge]));
  const limit = addD(slot.day, 7);
  list.forEach((x) => {
    x.badge = (x.w.clientId && badge[x.w.clientId]) || '';
    x.last = waitLast(x.w) && waitLast(x.w) <= limit ? waitLast(x.w) : '';
    x.rank = x.badge === 'Fiel' || x.badge === 'VIP' ? 0 : x.badge ? 1 : 2;
  });
  return list.sort((x, y) => {
    const p = x.last || '9', q = y.last || '9';
    return p !== q ? (p < q ? -1 : 1) : x.rank - y.rank || (x.w.createdAt < y.w.createdAt ? -1 : 1);
  });
}

// Aviso para horário digitado à mão (não bloqueia, só avisa)
export function timeWarning(data, day, time, len, ignoreId, past) {
  if (!/^\d\d:\d\d$/.test(time || '')) return '';
  const m = toMin(time);
  const hit = data.appts.find((a) => a.day === day && a.id !== ignoreId && m < toMin(a.time) + (a.dur || 30) && m + len > toMin(a.time));
  if (hit) return 'Bate com ' + apptName(data, hit).split(' ')[0] + ' às ' + hit.time + '.';
  const start = data.settings.start || '08:00', end = data.settings.end || '19:00';
  if (m < toMin(start) || m + len > toMin(end)) return 'Fora do seu horário de atendimento (' + start + ' às ' + end + ').';
  if (day === today() && !past) { const n = new Date(); if (m < n.getHours() * 60 + n.getMinutes()) return 'Esse horário já passou hoje.'; }
  return '';
}

// Perfil automático de cada cliente: visitas, gasto, ritmo, selo
export function clientProfiles(data) {
  const T = today();
  const paid = data.appts.filter((a) => a.paid && a.clientId);
  const list = data.clients.map((c) => {
    const mine = paid.filter((a) => a.clientId === c.id).sort((a, b) => (a.day < b.day ? 1 : -1));
    const history = mine.map((a) => ({ date: a.day, service: (a.services || []).join(' + '), price: a.price || 0 }));
    if (c.lastVisit && !history.some((h) => h.date === c.lastVisit)) {
      history.push({ date: c.lastVisit, service: 'Visita antes do app', price: 0, before: true });
      history.sort((a, b) => (a.date < b.date ? 1 : -1));
    }
    const dates = history.map((h) => h.date);
    const none = dates.length === 0;
    const days = none ? null : diffD(T, dates[0]);
    const gaps = dates.slice(1).map((dt, i) => diffD(dates[i], dt));
    const short = gaps.filter((g) => g <= 45);
    const normal = short.length ? short : gaps;
    const every = normal.length ? Math.round(normal.reduce((t, g) => t + g, 0) / normal.length) : (c.every ? Number(c.every) : null);
    const recent = dates.filter((dt) => diffD(T, dt) <= 90).length;
    const backIdx = gaps.findIndex((g) => g > 30);
    const returned = backIdx >= 0 && diffD(T, dates[backIdx]) <= 60;
    const count = {};
    history.forEach((h) => { if (!h.before) (h.service || '').split(' + ').forEach((s) => { if (s) count[s] = (count[s] || 0) + 1; }); });
    const fav = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || c.interest || '';
    const spent = mine.reduce((t, a) => t + (a.price || 0), 0);
    const visits = mine.length + (c.visitsBefore ? Number(c.visitsBefore) : 0) + (history.some((h) => h.before) ? 1 : 0);
    const lastPay = mine.find((a) => a.pays && a.pays[0]);
    const method = lastPay ? lastPay.pays[0].method : '';
    let bdIn = 999;
    if (/^\d{2}\/\d{2}$/.test(c.bday || '')) {
      const [d, m] = c.bday.split('/').map(Number);
      const now = pd(T);
      // 29/02 em ano que não é bissexto: comemora em 28/02 (e não em 1/03)
      const at = (y) => new Date(y, m - 1, m === 2 && d === 29 && new Date(y, 1, 29).getMonth() !== 1 ? 28 : d);
      let bd = at(now.getFullYear());
      if (bd < now) bd = at(now.getFullYear() + 1);
      bdIn = Math.round((bd - now) / 86400000);
    }
    const due = every !== null && !none ? addD(dates[0], every) : null;
    // horário já marcado de hoje em diante: não precisa chamar
    const booked = data.appts.filter((a) => a.clientId === c.id && !a.paid && a.day >= T).map((a) => a.day).sort()[0] || null;
    const back = nextBack(data, c, T);
    const backNow = !!back && !booked && back.due <= T && back.days <= 120;
    // some quando passa de 30 dias, ou de uma vez e meia o ritmo dela (quem vem a cada 40 dias só some depois de 60),
    // e nunca antes de uma semana depois da hora de refazer o serviço
    const goneAfter = Math.max(30, every ? Math.round(every * 1.5) : 0, back ? back.every + 7 : 0);
    const overdue = every !== null && !none && days > every + 3 && days <= goneAfter;
    return { ...c, history, days, every, fav, spent, visits, method, bdIn, due, overdue, gaps, backIdx, returned, recent, none, goneAfter, booked, back, backNow };
  });
  const top = list.filter((x) => x.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 2).map((x) => x.id);
  // VIP: entre as 2 que mais gastaram com pelo menos 3 atendimentos ou R$ 300 gastos, ou quem indicou 2 ou mais
  list.forEach((c) => {
    c.badge = c.none ? 'Nova' : c.days > c.goneAfter ? 'Sumida' : (top.includes(c.id) && (c.visits >= 3 || c.spent >= 300)) || (c.refs || 0) >= 2 ? 'VIP' : c.visits <= 2 ? 'Nova' : (c.returned && c.recent < 3) ? 'Voltou' : 'Fiel';
  });
  // Quem chamar: hora de refazer o serviço, passou do ritmo ou sumiu. Fica de fora quem já tem horário marcado
  // e quem foi chamada nos últimos 7 dias (c.called), para não mandar mensagem repetida.
  list.forEach((c) => {
    c.toCall = !c.booked && !(c.called && diffD(T, c.called) < 7) && (c.badge === 'Sumida' ? c.days <= 120 : c.overdue || c.backNow);
    c.lateBy = Math.max(c.none ? 0 : c.days - (c.every || 30), c.backNow ? c.back.days - c.back.every : -999);
  });
  return list;
}

export const agoDays = (n) => (n === 0 ? 'hoje' : n === 1 ? 'ontem' : 'há ' + n + ' dias');

export function rhythmLine(c) {
  if (c.booked && (c.overdue || c.badge === 'Sumida' || (c.back && c.back.due <= today()))) return 'Já tem horário marcado: ' + dayWord(c.booked) + '.';
  if (c.backNow && c.badge !== 'Sumida') return 'Hora de voltar para ' + c.back.service.toLowerCase() + ': fez ' + c.back.did.toLowerCase() + ' ' + agoDays(c.back.days) + '.';
  if (c.none) return 'Ainda sem atendimento registrado. O ritmo aparece depois das primeiras visitas.';
  if (c.badge === 'Sumida') return 'Faz ' + c.days + ' dias que não vem. Vale mandar uma mensagem.';
  if (c.badge === 'Voltou' && c.due) return 'Voltou depois de ' + c.gaps[c.backIdx] + ' dias sem vir. Vale chamar de novo por volta de ' + ddmm(c.due) + '.';
  if (c.every === null && c.back) return 'Deve voltar para ' + c.back.service.toLowerCase() + ' por volta de ' + ddmm(c.back.due) + '.';
  if (c.every === null) return (c.days === 0 ? 'Primeira visita hoje.' : 'Última visita há ' + c.days + ' dias.') + ' O ritmo aparece depois da 2ª visita.';
  if (c.overdue) return 'Passou ' + (c.days - c.every) + ' dias do tempo que ela costuma voltar.';
  return 'Dentro do ritmo: deve voltar por volta de ' + ddmm(c.due) + '.';
}

export function lastShort(c) {
  if (c.none) return 'ainda sem visita';
  return c.days === 0 ? 'veio hoje' : c.days === 1 ? 'veio ontem' : 'há ' + c.days + ' dias';
}

// Mensagens prontas: cada uma é um modelo que a manicure pode mudar em Minha conta > Minhas mensagens.
// Os campos entre colchetes ([nome], [dia]...) são trocados na hora de abrir o WhatsApp.
export const FIELDS = {
  nome: 'primeiro nome da cliente',
  dia: 'dia do horário (hoje, 17/12; amanhã, 18/12; sexta, 21/12)',
  'horário': 'hora marcada, ex.: 14:00',
  'serviço': 'serviço do horário ou o favorito dela',
  valor: 'preço do horário',
  sinal: 'valor do sinal',
  interesse: 'o que a lead quer fazer'
};
const AG = ['nome', 'dia', 'horário', 'serviço', 'valor'];
export const MSGS = {
  confirm: { group: 'Agenda', title: 'Ao marcar o horário', fields: [...AG, 'sinal'], note: 'Vai quando você marca um horário novo e deixa "Mandar mensagem no WhatsApp" ligado.', text: 'Agendamento confirmado! 💗\n\n✨ Detalhes do seu atendimento:\n\n📌 Serviço: [serviço]\n📅 Data: [dia]\n🕒 Horário: [horário]\n\nSobre a pontualidade: trabalhamos com uma tolerância máxima de 10 minutos de atraso. Após esse período, poderá ser necessário reavaliar a realização do atendimento, considerando os próximos horários agendados.\n\nPedimos, por gentileza, que se organize para chegar no horário marcado, respeitando o tempo reservado especialmente para você.\n\nQualquer dúvida, pode falar comigo por aqui!' },
  presence: { group: 'Agenda', title: 'Confirmação de presença', fields: [...AG, 'sinal'], note: 'Vai pelo botão Confirmar no horário já marcado, na Agenda e no Início.', text: 'Oi, [nome]! Passando para confirmar seu horário de [dia] às [horário] ([serviço]). Posso contar com você? Me responde aqui, por favor.' },
  remind: { group: 'Agenda', title: 'Lembrete da véspera', fields: AG, text: 'Oi, [nome]! Lembrete: [dia] às [horário] tem seu horário de [serviço]. Qualquer imprevisto me avisa, tá? Até lá!' },
  resched: { group: 'Agenda', title: 'Aviso de remarcação', fields: AG, text: 'Oi, [nome]! Seu horário de [serviço] foi remarcado para [dia] às [horário]. Combinado?' },
  wait: { group: 'Agenda', title: 'Vagou um horário', fields: AG, note: 'Vai para quem está na lista de espera, quando alguém desmarca ou remarca.', text: 'Oi, [nome]! Vagou um horário [dia] às [horário] e lembrei de você ([serviço]). Quer que eu reserve? Me responde aqui, por favor.' },
  lead: { group: 'Leads', title: 'Retorno de lead', fields: ['nome', 'interesse'], text: 'Oi, [nome]! Obrigada pelo contato. Sobre [interesse], tenho horários livres esta semana. Qual dia fica melhor para você?' },
  bday: { group: 'Clientes', title: 'Aniversário', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Vi que seu aniversário está chegando. Parabéns adiantado! Separei um mimo para você no próximo horário. Quer agendar?' },
  due: { group: 'Clientes', title: 'Hora de voltar', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Já está na hora de fazer [serviço]. Tenho horários esta semana, quer que eu reserve um para você?' },
  missing: { group: 'Clientes', title: 'Cliente sumida', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Faz um tempinho que você não aparece, estou com saudade! Tenho horários livres esta semana. Quer que eu reserve um para você?' },
  back: { group: 'Clientes', title: 'Cliente que voltou', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Que bom que você voltou! Já quer deixar seu próximo horário marcado? Assim não fica muito tempo sem cuidar das unhas.' },
  generic: { group: 'Clientes', title: 'Chamar cliente (outras)', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Tudo bem? Quer que eu já reserve seu próximo horário?' },
  gAll: { group: 'Mensagem para o grupo', title: 'Todas as clientes', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Tudo bem? Tenho horários livres esta semana. Quer que eu reserve um para você?' },
  gVIP: { group: 'Mensagem para o grupo', title: 'Grupo VIP', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Você é uma das minhas clientes mais especiais. Abri alguns horários esta semana e quis te avisar primeiro. Quer um?' },
  gFiel: { group: 'Mensagem para o grupo', title: 'Grupo Fiel', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Obrigada por estar sempre comigo. Já quer garantir seu próximo horário?' },
  gNova: { group: 'Mensagem para o grupo', title: 'Grupo Nova', fields: ['nome', 'serviço'], text: 'Oi, [nome]! Obrigada por ter vindo! O que achou do resultado? Quando quiser repetir, é só me chamar.' }
};
// Grupo de clientes → modelo usado na mensagem em grupo (Sumida, Voltou e aniversário usam os mesmos das mensagens individuais)
export const GROUP_KEY = { Todas: 'gAll', VIP: 'gVIP', Fiel: 'gFiel', Nova: 'gNova', Sumida: 'missing', Voltou: 'back', bday: 'bday' };

export const SAMPLE = { nome: 'Ana', dia: 'amanhã, 18/12', 'horário': '14:00', 'serviço': 'Pé e mão', valor: 'R$ 60,00', sinal: 'R$ 20,00', interesse: 'alongamento em gel' };

export const msgTpl = (settings, key) => {
  const t = settings && settings.msgs && settings.msgs[key];
  return t && t.trim() ? t : MSGS[key].text;
};
// Troca [campo] pelo valor. Aceita com ou sem acento e maiúsculas ([horario], [Nome]).
export function fillMsg(tpl, vals) {
  const by = {};
  Object.keys(vals).forEach((k) => { by[norm(k)] = vals[k]; });
  return tpl.replace(/\[([^\[\]]{1,20})\]/g, (m, k) => { const v = by[norm(k).trim()]; return v == null ? m : v; });
}
export const msgText = (settings, key, vals) => fillMsg(msgTpl(settings, key), vals);

// Sempre com o número do dia: "hoje, 17/12", "amanhã, 18/12", "sexta, 21/12"
export const dayWord = (x) => (x === today() ? 'hoje, ' + dm(x) : x === addD(today(), 1) ? 'amanhã, ' + dm(x) : dayLabel(x));
export const apptVals = (name, day, time, svc, price) => ({ nome: first(name), dia: dayWord(day), 'horário': time, 'serviço': svc, valor: money(price) });
export const personVals = (name, fav, interest) => ({ nome: first(name), 'serviço': (fav || 'as unhas').toLowerCase(), interesse: (interest || 'o atendimento').toLowerCase() });

// Mensagem de agendamento. O sinal não é mais colado no fim (Luiz pediu); quem quiser usa o campo [sinal] no texto.
export const confirmText = (settings, vals) => msgText(settings, 'confirm', { ...vals, sinal: money(num((settings.deposit || {}).value)) });

// Confirmação de presença (botão Confirmar no horário já marcado). [sinal] também funciona aqui.
export const presenceText = (settings, vals) => msgText(settings, 'presence', { ...vals, sinal: money(num((settings.deposit || {}).value)) });

export function clientMessage(c, settings) {
  const pick = c.bdIn <= 6 ? ['Mandar parabéns', 'bday', 'Aniversário']
    : c.badge === 'Sumida' ? ['Mensagem "faz tempo que não vem"', 'missing', 'Cliente sumida']
    : c.backNow ? ['Chamar para voltar', 'due', 'Hora de voltar']
    : c.badge === 'Voltou' ? ['Garantir o próximo horário', 'back', 'Cliente que voltou']
    : c.overdue ? ['Chamar para voltar', 'due', 'Hora de voltar']
    : ['Chamar no WhatsApp', 'generic', 'Mensagem'];
  return [pick[0], msgText(settings, pick[1], personVals(c.name, pick[1] === 'due' && c.backNow ? c.back.service : c.fav)), pick[2], pick[1]];
}

// ---------- vários aparelhos ----------
// Cada item (cliente, lead, horário, gasto, serviço) guarda quando mudou (u). O que foi apagado fica anotado em del.
// Assim, quando dois aparelhos salvam, o app junta os dois em vez de um apagar o que o outro fez.
export const COLS = ['clients', 'leads', 'appts', 'purchases', 'services', 'cancels', 'waits'];
const PARTS = ['settings', 'profile'];

export function stampChanges(prev, next, now = Date.now()) {
  if (!prev) return next;
  next.del = { ...(next.del || {}) };
  next.stamps = { ...(next.stamps || {}) };
  for (const k of COLS) {
    const before = new Map((prev[k] || []).map((x) => [x.id, JSON.stringify(x)]));
    const ids = new Set();
    (next[k] || []).forEach((x) => {
      ids.add(x.id);
      if (before.get(x.id) !== JSON.stringify(x)) x.u = now;
    });
    before.forEach((_, id) => { if (!ids.has(id)) next.del[id] = now; });
  }
  for (const p of PARTS) if (JSON.stringify(prev[p]) !== JSON.stringify(next[p])) next.stamps[p] = now;
  // anotações de apagados com mais de 120 dias já não servem
  const old = now - 120 * 86400000;
  Object.keys(next.del).forEach((id) => { if (next.del[id] < old) delete next.del[id]; });
  return next;
}

export function mergeData(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const out = { ...local };
  const del = { ...(remote.del || {}) };
  Object.entries(local.del || {}).forEach(([id, t]) => { if (!(del[id] >= t)) del[id] = t; });
  out.del = del;
  for (const k of COLS) {
    const rem = new Map((remote[k] || []).map((x) => [x.id, x]));
    const list = [];
    const seen = new Set();
    (local[k] || []).forEach((x) => {
      const r = rem.get(x.id);
      const pick = r && (r.u || 0) > (x.u || 0) ? r : x;
      seen.add(x.id);
      if (!(del[x.id] >= (pick.u || 0))) list.push(pick);
    });
    (remote[k] || []).forEach((x) => { if (!seen.has(x.id) && !(del[x.id] >= (x.u || 0))) list.push(x); });
    out[k] = list;
  }
  out.stamps = { ...(local.stamps || {}) };
  for (const p of PARTS) {
    const lt = (local.stamps || {})[p] || 0, rt = (remote.stamps || {})[p] || 0;
    if (rt > lt) { out[p] = remote[p]; out.stamps[p] = rt; }
  }
  return out;
}
