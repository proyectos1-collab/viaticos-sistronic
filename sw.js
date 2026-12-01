const CACHE = 'viaticos-v102';
const FILES = ['./vendor/jszip.min.js', './vendor/plantilla.xlsx', './', './index.html', './manifest.webmanifest', './vendor/xlsx.full.min.js', './vendor/pdf.min.mjs', './vendor/pdf.worker.min.mjs', './vendor/firebase.mjs', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // Red primero, sin usar la caché HTTP del navegador (GitHub Pages guarda 10 min), para recibir siempre la última versión; caché si no hay internet
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
});
// v85: al tocar una notificación se abre la app (o se trae al frente) en esa solicitud o legalización
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = (e.notification.data || {}).noti || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).origin === self.location.origin);
    if (c) { c.postMessage({ noti: id }); return c.focus(); }
    return self.clients.openWindow('./' + (id ? '?noti=' + encodeURIComponent(id) : ''));
  }));
});
