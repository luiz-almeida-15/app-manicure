// Guarda o app no aparelho para abrir rápido e funcionar sem internet.
// Rede primeiro (para receber atualizações), cópia guardada se estiver sem internet.
const CACHE = 'manicure-v32';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'lib.js', 'store.js', 'importer.js', 'exportar.js', 'config.js', 'vendor/preact-htm.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const fonts = url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
  if (!same && !fonts) return; // banco de dados e login sempre direto na rede
  e.respondWith(
    // no-cache: confere com o servidor sempre (o GitHub Pages deixaria o navegador usar cópia velha por 10 min)
    fetch(same ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
