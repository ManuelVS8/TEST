// Service worker de Rota (Trabajo Social).
// La app y los paquetes se piden siempre a la red primero (así se actualizan solos)
// y se guardan en caché para poder usarlos sin conexión.
// Solo toca cachés que empiezan por "rota-" (el dominio github.io es compartido con otras apps).
const CACHE = 'rota-1';
const CORE = [
  './',
  'index.html',
  'manifest.json',
  'iconos/icon-192.png',
  'iconos/icon-512.png',
  'iconos/apple-touch-icon.png',
  'paquetes/index.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('rota-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const scope = self.registration.scope;

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const shell = (await cache.match('index.html')) || (await cache.match(scope));
      if (shell) return shell;
    }
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.url.startsWith(scope)) {
    const p = url.pathname;
    if (req.mode === 'navigate' || p.endsWith('.html') || p.endsWith('.json') || p.endsWith('/') || p.endsWith('.js')) {
      e.respondWith(networkFirst(req));
    } else {
      e.respondWith(cacheFirst(req));
    }
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req));
  }
});
