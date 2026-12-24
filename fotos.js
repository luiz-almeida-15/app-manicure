// Fotos dos trabalhos. A foto fica num arquivo à parte (Supabase Storage, pasta privada de cada manicure);
// nos dados do app entra só a anotação em data.photos: { id, clientId, apptId, day, at }.
// Cada aparelho guarda uma cópia (IndexedDB): abre rápido, funciona sem internet e não gasta a transferência do plano grátis.
import { CLOUD, currentUser, authFetch } from './store.js';

const BUCKET = 'fotos';
export const MAX_FOTOS = 1000; // por manicure; o mesmo limite está no supabase.sql
const SIDE = 1280;             // lado maior, em pixels
const TARGET = 160 * 1024;     // tamanho que a foto comprimida tenta não passar

// ---------- compressão ----------
function readImage(file) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => ok([img, url]);
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('Não deu para abrir essa foto. Tente outra ou tire um print dela.')); };
    img.src = url;
  });
}
// Diminui e regrava em JPEG. Regravar também tira o local (GPS) que o celular põe na foto.
export async function compress(file) {
  const [img, url] = await readImage(file);
  try {
    const cv = document.createElement('canvas');
    let blob = null;
    for (const [side, q] of [[SIDE, 0.75], [SIDE, 0.6], [1024, 0.6], [1024, 0.45]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q));
      if (blob && blob.size <= TARGET) break;
    }
    if (!blob) throw new Error('Não deu para preparar essa foto.');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

// ---------- cópia no aparelho ----------
// Registro: { id, uid, buf, state }  state: 'up' (falta subir), 'ok' (já está na nuvem), 'del' (falta apagar da nuvem)
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((ok, fail) => {
      const r = indexedDB.open('mani-fotos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fail(r.error);
    });
    dbp.catch(() => { dbp = null; });
  }
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction('fotos', mode);
    const req = fn(t.objectStore('fotos'));
    t.oncomplete = () => ok(req && req.result);
    t.onerror = t.onabort = () => fail(t.error);
  });
}
const get = (id) => tx('readonly', (s) => s.get(id));
const put = (r) => tx('readwrite', (s) => s.put(r));
const drop = (id) => tx('readwrite', (s) => s.delete(id));
const mine = async (uid) => ((await tx('readonly', (s) => s.getAll())) || []).filter((r) => r.uid === uid);

// ---------- situação do envio (para a ficha mostrar) ----------
let status = { waiting: new Set(), problem: '' };
let subs = [];
export const getStatus = () => status;
export function onStatus(fn) { subs.push(fn); return () => { subs = subs.filter((x) => x !== fn); }; }
function setStatus(p) { status = { ...status, ...p }; subs.forEach((fn) => fn(status)); }

// ---------- nuvem ----------
const path = (uid, id) => '/storage/v1/object/' + BUCKET + '/' + uid + '/' + id + '.jpg';
// O Storage às vezes responde 400 com o código de verdade dentro do texto
async function codeOf(res) {
  try { const j = await res.json(); return Number(j.statusCode) || res.status; } catch (e) { return res.status; }
}

let running = null, again = false, timer = null;
// Sobe o que falta subir e apaga o que falta apagar. Pode chamar à vontade: só roda um por vez.
export function sync() {
  if (!CLOUD) return Promise.resolve();
  if (running) { again = true; return running; }
  running = work().catch(() => { /* aparelho sem IndexedDB: nada a subir */ }).finally(() => { running = null; if (again) { again = false; sync(); } });
  return running;
}
async function work() {
  const u = currentUser();
  if (!u) return;
  clearTimeout(timer);
  const todo = (await mine(u.id)).filter((r) => r.state !== 'ok');
  setStatus({ waiting: new Set(todo.filter((r) => r.state === 'up').map((r) => r.id)) });
  let problem = '';
  for (const { id, state } of todo) {
    let code;
    try {
      // lê de novo: a foto pode ter sido apagada enquanto as outras subiam
      const r = await get(id);
      if (!r || r.state !== state) continue;
      const res = state === 'del'
        ? await authFetch(path(u.id, id), { method: 'DELETE' })
        : await authFetch(path(u.id, id), { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'cache-control': 'max-age=31536000' }, body: r.buf });
      code = res.ok ? 200 : await codeOf(res);
    } catch (e) { problem = 'offline'; break; }
    if (state === 'del') {
      if (code === 200 || code === 404) await drop(id); else problem = 'erro';
      continue;
    }
    if (code === 200 || code === 409) { // 409: já tinha subido e a resposta se perdeu
      const now = await get(id);
      if (now && now.state === 'up') await put({ ...now, state: 'ok' });
      const w = new Set(status.waiting); w.delete(id); setStatus({ waiting: w });
    } else { problem = code === 404 || code === 403 ? 'recusada' : 'erro'; }
  }
  setStatus({ problem });
  if (problem) timer = setTimeout(sync, problem === 'recusada' ? 300000 : 30000);
}
window.addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });

// ---------- uso pelo app ----------
const urls = new Map(); // id → { url, blob } das fotos já abertas
const keep = (id, blob) => { const v = { url: URL.createObjectURL(blob), blob }; urls.set(id, v); return v; };
const release = (id) => { const v = urls.get(id); if (v) { URL.revokeObjectURL(v.url); urls.delete(id); } };

export async function add(uid, id, file) {
  const blob = await compress(file);
  try { await put({ id, uid, buf: await blob.arrayBuffer(), state: CLOUD ? 'up' : 'ok' }); }
  catch (e) { throw new Error('Sem espaço no aparelho para guardar a foto.'); }
  keep(id, blob);
}

export const opened = (id) => urls.get(id) || null;
const loading = new Map();
export function load(uid, id) {
  if (urls.has(id)) return Promise.resolve(urls.get(id));
  if (!loading.has(id)) loading.set(id, fetchOne(uid, id).finally(() => loading.delete(id)));
  return loading.get(id);
}
async function fetchOne(uid, id) {
  const r = await get(id).catch(() => null);
  if (r && r.buf && r.uid === uid) return keep(id, new Blob([r.buf], { type: 'image/jpeg' }));
  if (!CLOUD) throw new Error('Foto não encontrada');
  const res = await authFetch(path(uid, id).replace('/object/', '/object/authenticated/'));
  if (!res.ok) throw new Error([403, 404].includes(await codeOf(res)) ? 'Ainda não subiu do outro aparelho' : 'Não abriu agora');
  const buf = await res.arrayBuffer();
  put({ id, uid, buf, state: 'ok' }).catch(() => { /* sem espaço: abre da nuvem de novo na próxima vez */ });
  return keep(id, new Blob([buf], { type: 'image/jpeg' }));
}

export async function remove(uid, ids) {
  for (const id of ids) {
    release(id);
    try { if (CLOUD) await put({ id, uid, state: 'del' }); else await drop(id); } catch (e) { /* sem IndexedDB */ }
  }
  sync();
}

// Tira do aparelho as cópias de fotos apagadas em outro aparelho
export async function tidy(uid, photos) {
  const ids = new Set(photos.map((p) => p.id));
  try { for (const r of await mine(uid)) if (r.state === 'ok' && !ids.has(r.id)) { release(r.id); await drop(r.id); } } catch (e) { /* tudo bem */ }
}

// Ao sair: apaga as cópias do aparelho. O que ainda não subiu fica guardado para quando ela entrar de novo.
export async function forget(uid, all) {
  [...urls.keys()].forEach(release);
  setStatus({ waiting: new Set(), problem: '' });
  try { for (const r of await mine(uid)) if (all || r.state === 'ok') await drop(r.id); } catch (e) { /* tudo bem */ }
}

// Apagar a conta: os arquivos precisam sair antes do login (o banco não apaga arquivos sozinho)
export async function removeAll(uid) {
  if (!CLOUD) return;
  const post = (p, method, body) => authFetch(p, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const fail = () => new Error('Não deu para apagar as fotos agora. Tente de novo em alguns minutos.');
  for (let i = 0; i < 50; i++) {
    const res = await post('/storage/v1/object/list/' + BUCKET, 'POST', { prefix: uid, limit: 100, offset: 0 });
    if (!res.ok) { if ((await codeOf(res)) === 404) return; throw fail(); } // 404: o espaço de fotos nunca foi criado
    const names = (await res.json()).map((f) => uid + '/' + f.name);
    if (!names.length) return;
    const del = await post('/storage/v1/object/' + BUCKET, 'DELETE', { prefixes: names });
    if (!del.ok) throw fail();
  }
  throw fail();
}
