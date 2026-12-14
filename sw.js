/* JEE SAATHI service worker — batch 770.
   No library. The whole app is one inlined candidate.html, so the shell is small: the document, the
   manifest and the two icons. The cache name carries the build sha, so a new build can never reuse an
   old cache; activate deletes every cache that is not this one. */

const BUILD = 'c53e890ffcadc81ddc391be0eb35335e57fab63be98885721c645369dba4d79e';                 /* sha256 of the shipped candidate.html */
const CACHE = 'jee-saathi-' + BUILD;

/* exactly what ships next to the worker */
const SHELL = ['./', './index.html', './candidate.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

/* never cached: AI endpoints, the model hosts and anything that is not the app itself */
const BLOCKED_HOSTS = ['api.groq.com', 'generativelanguage.googleapis.com', 'openrouter.ai', 'workers.dev'];

function blocked(url) {
  if (url.origin !== self.location.origin) return true;
  return BLOCKED_HOSTS.some(h => url.hostname === h || url.hostname.endsWith('.' + h));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    /* addAll fails the whole install if one entry 404s, which is what we want: a shell that is not
       complete is worse than no worker at all */
    await cache.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;                      /* never a POST, never an AI request */
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (blocked(url)) return;                              /* let the network handle it */
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isDocument = req.mode === 'navigate' || url.pathname.endsWith('/candidate.html') || url.pathname.endsWith('/');
  const isManifest = url.pathname.endsWith('/manifest.webmanifest');

  if (isDocument || isManifest) {
    /* cache-first, so a cold device opens the app; the network copy refreshes the cache in the
       background, so the next load after a deploy is the new build */
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req).then(res => {
        if (res && res.ok && res.type !== 'opaque') cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      if (hit) { event.waitUntil(network); return hit; }
      const res = await network;
      if (res) return res;
      return new Response('<!doctype html><meta charset="utf-8"><title>JEE SAATHI</title><p>This page has not been saved for offline use yet. Open it once with a connection.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    })());
    return;
  }

  /* everything else: network first, cache as the fallback */
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type !== 'opaque') cache.put(req, res.clone());
      return res;
    } catch (e) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      throw e;
    }
  })());
});
