/* Jaringan dulu (selalu versi terbaru), cache hanya saat offline. */
const CACHE = 'warung-3.0.2';
const FILES = ['./', 'index.html', 'login.html', 'admin.html', 'style.css', 'admin.css', 'pwa.js', 'splash.js', 'catalog.js', 'database.js', 'seed.js', 'services.js', 'art.js', 'ui.js', 'store.js', 'login.js', 'admin.js', 'pos.js', 'inventory.js', 'finance.js', 'settings.js', 'manifest.json', 'assets/icon.svg', 'assets/qris.webp', 'assets/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(FILES.map(f => c.add(f)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('warung-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req.url, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
