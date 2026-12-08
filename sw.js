// ともしび service worker — app shell is network-first (always fresh), avatar images are cache-first (they never change)
const C = 'tomoshibi-v19', IMG = 'tomoshibi-ava-v1';
const A = ['./', 'index.html', 'styles.css', 'app.js', 'ava.js', 'data.js', 'manifest.webmanifest', 'icon-192.png', 'ava/tomoshibi-f88.webp', 'ava/tomoshibi-f160.webp', 'ava/tomoshibi-b96.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(A))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== IMG).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || e.request.method !== 'GET') return;
  if (u.pathname.includes('/ava/')) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(IMG).then(x => x.put(e.request, c)); } return r; })));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});
