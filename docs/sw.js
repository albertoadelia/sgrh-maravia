/* SGRH-Marávia – versão Web: guarda as páginas do programa para abrir mesmo sem Internet.
   Os dados não passam por aqui (ficam cifrados no IndexedDB). Autor: Alberto Adélia Manhice */
const CACHE = 'sgrh-web-v2.20.0';
// 2.14.5 (auditoria A): shell mínimo pré-guardado, para abrir offline mesmo à primeira
const SHELL = ['./', 'app.css', 'icones.svg', 'icone-192.png', 'icone-512.png', 'icone-maskable-192.png', 'icone-maskable-512.png', 'js/nucleo.js', 'js/datas.js', 'js/arranque.js'];
self.addEventListener('install', e => {
  // a versão antiga CONTINUA a servir até a nova estar íntegra (shell guardado sem falhas)
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => { }));
});
self.addEventListener('message', e => { if (e.data === 'sgrh-actualizar') self.skipWaiting(); });
self.addEventListener('activate', e => {
  // 2.14.5 (119 + auditoria A): as caches antigas só saem quando a nova tem o shell; as páginas
  // abertas recebem o aviso acessível «Nova versão disponível – Actualizar»
  e.waitUntil(caches.open(CACHE).then(c => c.keys()).then(ks => {
    if (!ks.length) return; // shell não ficou íntegro: mantém a versão anterior a servir
    return caches.keys().then(ks2 => Promise.all(ks2.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(() => self.clients.matchAll()).then(cs => cs.forEach(c => { try { c.postMessage({ tipo: 'versao-nova', versao: CACHE.replace('sgrh-web-v', '') }); } catch (x) { } }));
  }));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // só GET do mesmo destino, sem dados (api/ e envelopes ficam de fora da cache)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/') || u.pathname.endsWith('acesso-web.json') || u.pathname.endsWith('config-web.js')) return;
  // rede primeiro (versão sempre actual); sem rede, a cópia guardada.
  // 2.14.7 (auditoria 15): o fallback para «./» (o index.html) vale APENAS para navegações –
  // um asset inexistente (imagem, JS, GeoJSON) devolve erro em vez de uma página HTML falsa.
  // 2.20.0 (7.1): «no-cache» = pergunta sempre ao site se o ficheiro mudou (resposta 304 leve quando não
  // mudou). Antes a cache HTTP do navegador podia servir o nucleo.js antigo e a Web mostrava a versão anterior.
  let pedido = e.request;
  try { pedido = e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' }); } catch (x) { pedido = e.request; }
  e.respondWith(fetch(pedido).then(r => { if (r && r.ok && (r.type === 'basic' || r.type === 'cors')) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => {
    if (e.request.mode === 'navigate') return caches.match('./');
    return caches.match(e.request).then(r => r || Response.error());
  }));
});
