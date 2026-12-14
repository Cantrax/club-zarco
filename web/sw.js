// Service worker del Club Zarco: permite instalar la app y abrirla aunque falle la conexión.
// Las páginas propias van "primero la red" (así cada publicación llega al momento) y se guardan para cuando no haya red.
// Las librerías de Firebase llevan la versión en la dirección y no cambian: se guardan la primera vez.
// Los datos (Firestore, inicio de sesión) nunca pasan por aquí.
const VERSION = 'zarco-v5';
const BASICO = ['/', '/index.html', '/config.js', '/logo.png', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/favicon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASICO)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET') return;
  if (url.origin === location.origin) {
    e.respondWith(fetch(r, { cache: 'no-store' }).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(r, copia)); }
      return res;
    }).catch(() => caches.match(r).then(x => x || (r.mode === 'navigate' ? caches.match('/index.html') : Response.error()))));
  } else if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.match(r).then(x => x || fetch(r).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(r, copia)); }
      return res;
    })));
  }
});

// Avisos en el móvil (Firebase Cloud Messaging). Los manda servidor/avisos.mjs desde GitHub.
// Si ya había un aviso del mismo tipo (mismo «tag»), se sustituye pero vuelve a sonar y vibrar (renotify).
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  const m = d.data || {}, n = d.notification || {};
  e.waitUntil(self.registration.showNotification(m.titulo || n.title || 'Zarco', {
    body: m.cuerpo || n.body || '', tag: m.tag || undefined, renotify: !!m.tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: m.url || './' },
  }));
});

// Al tocar el aviso se abre la app (o se trae al frente si ya estaba abierta).
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ls => {
    for (const c of ls) if ('focus' in c) return c.focus();
    return self.clients.openWindow(e.notification.data?.url || './');
  }));
});
