/* SGRH-Marávia – versão Web: guarda as páginas do programa para abrir mesmo sem Internet.
   Os dados não passam por aqui (ficam cifrados no IndexedDB). Autor: Alberto Adélia Manhice */
const CACHE = 'sgrh-web-v2.14.5';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data && e.data.tipo === 'ATIVAR_VERSAO') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/') || u.pathname.endsWith('acesso-web.json') || u.pathname.endsWith('config-web.js')) return;
  // rede primeiro (versão sempre actual); sem rede, a cópia guardada
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});
