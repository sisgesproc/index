/* SISPROC — service worker: guarda só os arquivos da página (casca do app) para abrir rápido e instalar como app.
   Nunca guarda nem intercepta chamadas à API (Google Apps Script): dados dos processos não ficam em cache. */
const VERSAO = 'sisproc-v1';
const CASCA = ['./', 'index.html', 'config.js', 'css/estilo.css', 'js/core.js', 'js/forms.js', 'js/paginas.js', 'js/lgpd.js', 'js/admin.js', 'js/iniciar.js', 'js/pwa.js', 'manifest.json', 'sisdoc-192x192.png', 'sisdoc-512x512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;   // API e qualquer outro domínio passam direto
  // rede primeiro (sempre a versão mais nova); sem internet, usa a cópia guardada
  e.respondWith(fetch(r).then((resp) => {
    if (resp && resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(r, copia)); }
    return resp;
  }).catch(() => caches.match(r).then((m) => m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
