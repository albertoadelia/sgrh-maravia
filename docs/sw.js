/* SGRH-Marávia – cache offline da aplicação, nunca dos pedidos /api/ nem dos envelopes de acesso. */
'use strict';

const CACHE = 'sgrh-web-v2.14.5-fix2';
const SHELL = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(SHELL, { cache: 'no-store' });
    if (!response.ok) throw new Error('Não foi possível obter o HTML da aplicação.');
    const html = await response.clone().text();
    const urls = new Set([SHELL]);
    const refs = html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi);
    for (const match of refs) {
      const url = new URL(match[1], SHELL);
      url.hash = '';
      if (url.origin === self.location.origin && !url.pathname.endsWith('acesso-web.json')) urls.add(url.href);
    }
    const cache = await caches.open(CACHE);
    await cache.put(SHELL, response);
    for (const url of urls) {
      if (url === SHELL) continue;
      const asset = await fetch(url, { cache: 'no-store' });
      if (!asset.ok || asset.status !== 200 || asset.type === 'opaque') {
        throw new Error('Um recurso necessário para a aplicação não foi carregado.');
      }
      await cache.put(url, asset);
    }
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('sgrh-web-') && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.tipo === 'ATIVAR_VERSAO') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname.includes('/api/') || url.pathname.endsWith('acesso-web.json')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    try {
      const response = await fetch(request);
      if (response.ok && response.status === 200 && response.type !== 'opaque') {
        await cache.put(request, response.clone());
      }
      if (response.ok) return response;
      if (cached) return cached;
      return response;
    } catch (error) {
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const shell = await cache.match(SHELL);
        if (shell) return shell;
      }
      throw error;
    }
  })());
});
