// Login e dados. Fala direto com a API do Supabase (sem biblioteca extra).
// Sem Supabase configurado, funciona em "modo teste", guardando só no aparelho.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { mergeData } from './lib.js';

export const CLOUD = !!(SUPABASE_URL && SUPABASE_KEY);
const SESSION_KEY = 'mani:session';
const LOCAL_USER = { id: 'local', email: '' };

const hdr = (token) => ({
  apikey: SUPABASE_KEY,
  'Content-Type': 'application/json',
  ...(token ? { Authorization: 'Bearer ' + token } : {})
});

function errText(j, fallback) {
  const m = (j && (j.error_description || j.msg || j.message || j.error)) || fallback;
  const map = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Falta confirmar o e-mail. Abra o link que chegou na sua caixa de entrada.',
    'User already registered': 'Já existe uma conta com esse e-mail. Toque em "Já tenho conta".',
    'Password should be at least 6 characters.': 'A senha precisa ter pelo menos 6 caracteres.'
  };
  if (map[m]) return map[m];
  if (/refresh token|jwt expired|session.*(expired|not found)/i.test(m)) return 'Sua sessão expirou. Entre de novo com seu e-mail e senha.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if (/at least 6/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Esse e-mail não parece válido.';
  return m;
}

async function call(path, opts = {}) {
  let res;
  try { res = await fetch(SUPABASE_URL + path, opts); }
  catch (e) { throw new Error('Sem internet. Tente de novo quando a conexão voltar.'); }
  const text = await res.text();
  let j = null; try { j = text ? JSON.parse(text) : null; } catch (e) { j = null; }
  if (!res.ok) { const err = new Error(errText(j, 'Erro ' + res.status)); err.status = res.status; err.code = j && j.code; throw err; }
  return j;
}

// ---------- sessão ----------
let session = null;
try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { session = null; }

function keepSession(j) {
  if (!j || !j.access_token) return null;
  session = {
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
    user: { id: j.user.id, email: j.user.email, name: (j.user.user_metadata || {}).name || '' }
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

// Estava logada e perdeu a sessão (o login venceu): o app precisa pedir para entrar de novo
export const sessionLost = () => CLOUD && !session;

export function currentUser() {
  if (!CLOUD) return LOCAL_USER;
  return session ? session.user : null;
}

let refreshing = null;
async function token() {
  if (!session) throw new Error('Sessão expirada. Entre de novo.');
  if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
  if (!refreshing) {
    refreshing = call('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: hdr(), body: JSON.stringify({ refresh_token: session.refresh_token })
    }).then((j) => { keepSession(j); return session.access_token; })
      .catch((e) => { if (e.status === 400 || e.status === 401) { signOutLocal(); emit('expired'); } throw e; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

// Chamada direta com o login dela (usada pelas fotos, que mandam e recebem arquivo em vez de texto)
export async function authFetch(path, opts = {}) {
  const t = await token();
  return fetch(SUPABASE_URL + path, { ...opts, headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + t, ...(opts.headers || {}) } });
}

export async function signIn(email, password) {
  const j = await call('/auth/v1/token?grant_type=password', {
    method: 'POST', headers: hdr(), body: JSON.stringify({ email: email.trim(), password })
  });
  return keepSession(j);
}

export async function signUp(email, password, name) {
  const redirect = location.origin + location.pathname;
  const j = await call('/auth/v1/signup?redirect_to=' + encodeURIComponent(redirect), {
    method: 'POST', headers: hdr(), body: JSON.stringify({ email: email.trim(), password, data: { name: name.trim() } })
  });
  if (j && j.access_token) return { session: keepSession(j) };
  return { needsConfirm: true };
}

export async function sendReset(email) {
  const redirect = location.origin + location.pathname;
  await call('/auth/v1/recover?redirect_to=' + encodeURIComponent(redirect), {
    method: 'POST', headers: hdr(), body: JSON.stringify({ email: email.trim() })
  });
}

export async function setNewPassword(password) {
  const t = await token();
  await call('/auth/v1/user', { method: 'PUT', headers: hdr(t), body: JSON.stringify({ password }) });
}

// Volta do link do e-mail (#access_token=...&type=signup|recovery)
export async function consumeHashLogin() {
  if (!CLOUD) return null;
  // link vencido ou já usado: o Supabase volta com #error=...
  if (/[#&]error(_code)?=/.test(location.hash)) {
    const p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    const code = p.get('error_code') || p.get('error') || '';
    throw new Error(/expired|otp/i.test(code) ? 'O link do e-mail venceu ou já foi usado. Entre com sua senha ou peça outro link.' : 'Não deu para abrir o link do e-mail. Entre com sua senha ou peça outro link.');
  }
  if (!location.hash.includes('access_token=')) return null;
  const p = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname + location.search);
  const access = p.get('access_token');
  const user = await call('/auth/v1/user', { headers: hdr(access) });
  keepSession({ access_token: access, refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in') || 3600), user });
  return p.get('type');
}

function signOutLocal() {
  session = null;
  localStorage.removeItem(SESSION_KEY);
}

export async function signOut() {
  // o que estava para subir fica marcado no aparelho e sobe quando ela entrar de novo (não vai para outra conta)
  clearTimeout(timer); pending = null;
  // celular dividido: ao sair, os dados já salvos na nuvem não ficam guardados no aparelho
  // (se algo ainda não subiu, fica guardado para subir quando ela entrar de novo)
  if (CLOUD && session && !isDirty(session.user.id)) localStorage.removeItem(localKey(session.user.id));
  if (CLOUD && session) {
    try { await call('/auth/v1/logout', { method: 'POST', headers: hdr(session.access_token) }); } catch (e) { /* tudo bem */ }
  }
  signOutLocal();
}

// Apaga a conta e todos os dados dela (função delete_my_account do supabase.sql)
export async function deleteAccount() {
  if (!CLOUD) return;
  const t = await token();
  const uid = session.user.id;
  try { await call('/rest/v1/rpc/delete_my_account', { method: 'POST', headers: hdr(t), body: '{}' }); }
  catch (e) { if (e.status === 404) throw new Error('Ainda não dá para apagar a conta por aqui. Fale com o suporte do app.'); throw e; }
  clearTimeout(timer); pending = null;
  localStorage.removeItem(localKey(uid)); localStorage.removeItem(dirtyKey(uid));
  signOutLocal();
}

// ---------- dados ----------
const localKey = (uid) => 'mani:data:' + uid;
const dirtyKey = (uid) => 'mani:dirty:' + uid;

export function loadLocal(uid) {
  try { return JSON.parse(localStorage.getItem(localKey(uid)) || 'null'); } catch (e) { return null; }
}

export async function loadRemote(uid) {
  const row = await loadRow(uid);
  return row ? row.data : null;
}
async function loadRow(uid) {
  if (!CLOUD) return null;
  const t = await token();
  const rows = await call('/rest/v1/user_data?select=data,updated_at&user_id=eq.' + uid, { headers: hdr(t) });
  return rows && rows[0] ? rows[0] : null;
}

// Dados que chegaram de outro aparelho (já juntados com os deste)
let remoteListeners = [];
export function onRemoteData(fn) { remoteListeners.push(fn); return () => { remoteListeners = remoteListeners.filter((x) => x !== fn); }; }

export function isDirty(uid) { return localStorage.getItem(dirtyKey(uid)) === '1'; }

let timer = null;
let pending = null;
let listeners = [];
export function onSyncStatus(fn) { listeners.push(fn); return () => { listeners = listeners.filter((x) => x !== fn); }; }
function emit(s) { listeners.forEach((fn) => fn(s)); }

export function save(uid, data) {
  data.savedAt = new Date().toISOString();
  localStorage.setItem(localKey(uid), JSON.stringify(data));
  if (!CLOUD) return;
  localStorage.setItem(dirtyKey(uid), '1');
  pending = { uid, data };
  emit('saving');
  clearTimeout(timer);
  timer = setTimeout(flush, 700);
}

export async function flush() {
  if (!CLOUD || !pending) return;
  const { uid, data } = pending;
  // outra conta entrou neste aparelho: o que era da anterior fica guardado para ela
  if (!session || session.user.id !== uid) { clearTimeout(timer); pending = null; return; }
  try {
    const t = await token();
    // junta com o que outro aparelho possa ter salvo e só grava se ninguém salvou no meio do caminho
    // (a gravação confere o updated_at lido; se mudou, lê de novo, junta de novo e tenta outra vez)
    let merged = data, done = false;
    for (let i = 0; i < 4 && !done; i++) {
      const row = await loadRow(uid);
      merged = row && row.data && row.data.savedAt !== data.savedAt ? mergeData(data, row.data) : data;
      const body = JSON.stringify({ user_id: uid, data: merged, updated_at: new Date().toISOString() });
      if (row) {
        const out = await call('/rest/v1/user_data?select=user_id&user_id=eq.' + uid + '&updated_at=eq.' + encodeURIComponent(row.updated_at), {
          method: 'PATCH', headers: { ...hdr(t), Prefer: 'return=representation' }, body
        });
        done = Array.isArray(out) && out.length > 0;
      } else {
        try { await call('/rest/v1/user_data', { method: 'POST', headers: { ...hdr(t), Prefer: 'return=minimal' }, body }); done = true; }
        catch (e) { if (e.status !== 409 || e.code === '23503') throw e; } // 409: outro aparelho criou a linha agora; lê de novo
      }
    }
    if (!done) throw new Error('outro aparelho salvando ao mesmo tempo');
    if (pending && pending.data === data) {
      pending = null; localStorage.removeItem(dirtyKey(uid));
      if (merged !== data) { localStorage.setItem(localKey(uid), JSON.stringify(merged)); remoteListeners.forEach((fn) => fn(merged)); }
      emit('saved');
    } else if (merged !== data) remoteListeners.forEach((fn) => fn(merged));
  } catch (e) {
    clearTimeout(timer);
    // conta apagada em outro aparelho (23503) ou login recusado: pede para entrar de novo em vez de "Sem internet" para sempre
    if (session && (e.code === '23503' || e.status === 401 || e.status === 403)) { signOutLocal(); emit('expired'); return; }
    if (!session) { emit('expired'); return; } // sem login não adianta tentar: os dados ficam marcados e sobem quando ela entrar de novo
    emit('offline');
    timer = setTimeout(flush, 15000);
  }
}

export function retryDirty(uid) {
  if (!CLOUD || !isDirty(uid)) return;
  const data = loadLocal(uid);
  if (data) { pending = { uid, data }; flush(); }
}

// Ao voltar para o app: busca o que outro aparelho salvou
let lastUid = null;
export function watchRemote(uid) { lastUid = uid; }
async function pull() {
  if (!CLOUD || !lastUid || !session || isDirty(lastUid)) return;
  try {
    const remote = await loadRemote(lastUid);
    const local = loadLocal(lastUid);
    if (!remote || (local && remote.savedAt === local.savedAt) || isDirty(lastUid)) return;
    const merged = mergeData(local, remote);
    localStorage.setItem(localKey(lastUid), JSON.stringify(merged));
    remoteListeners.forEach((fn) => fn(merged));
  } catch (e) { /* sem internet: tenta na próxima vez */ }
}

window.addEventListener('online', () => flush());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
