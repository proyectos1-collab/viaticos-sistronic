const CACHE = 'viaticos-v187';
const FILES = ['./vendor/jszip.min.js', './vendor/jsqr.min.js', './vendor/plantilla.xlsx', './', './index.html', './manifest.webmanifest', './vendor/xlsx.full.min.js', './vendor/pdf.min.mjs', './vendor/pdf.worker.min.mjs', './vendor/firebase.mjs', './vendor/leaflet.js', './vendor/leaflet.css', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // Red primero, sin usar la caché HTTP del navegador (GitHub Pages guarda 10 min), para recibir siempre la última versión; caché si no hay internet.
  // v105: con señal débil no se espera más de 3 segundos: se abre la copia guardada y la versión nueva se guarda por detrás para la próxima vez.
  const red = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; });
  const guardada = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined));
  e.waitUntil(red.catch(() => {}));
  e.respondWith(new Promise(ok => {
    let listo = false; const dar = r => { if (!listo && r) { listo = true; ok(r); } };
    const t = setTimeout(() => guardada().then(dar), 3000);
    red.then(r => { clearTimeout(t); dar(r); }).catch(() => { clearTimeout(t); guardada().then(r => { if (r) dar(r); else if (!listo) { listo = true; ok(Response.error()); } }); });
  }));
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
