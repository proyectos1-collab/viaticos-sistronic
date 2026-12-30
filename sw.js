const CACHE = 'viaticos-2.13-5110d2c1f8';
const FILES = ['./vendor/jszip.min.js', './vendor/jsqr.min.js', './vendor/plantilla.xlsx', './', './index.html', './manifest.webmanifest', './vendor/xlsx.full.min.js', './vendor/pdf.min.mjs', './vendor/pdf.worker.min.mjs', './vendor/firebase.mjs', './vendor/leaflet.js', './vendor/leaflet.css', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// 2.09: abre primero la copia guardada, sin esperar a internet. La versión nueva llega con este archivo (build.py le cambia la huella a CACHE),
// se instala completa por detrás y entra con la app en segundo plano (actAplicar en app.js).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE).catch(() => null);
    const g = c && await c.match(e.request, { ignoreSearch: true }); if (g) return g;
    try { const r = await fetch(e.request.url, { cache: 'no-cache' }); if (c && r.ok) c.put(e.request, r.clone()).catch(() => {}); return r; }
    catch (x) { const i = c && e.request.mode === 'navigate' && await c.match('./index.html'); if (i) return i; throw x; }
  })());
});
// 1.59: aviso que llega con la app cerrada (servicio-avisos). Siempre se muestra: iPhone quita el permiso si llega uno y no se ve nada.
self.addEventListener('push', e => {
  let d = {}; try { d = (e.data.json() || {}).data || {}; } catch {}
  const id = String(d.id || 'aviso');
  e.waitUntil(self.registration.showNotification(d.titulo || 'Viáticos Sistronic', { body: d.cuerpo || 'Tiene un aviso nuevo en la app', tag: 'viaticos-' + id, renotify: id[0] === 'R', icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { noti: id } }));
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
