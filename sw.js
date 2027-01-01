// Offline-Nutzung und Mitteilungen. Bei jeder neuen Fassung STAND erhöhen. Erinnerungen liegen woanders und bleiben unberührt.
const STAND = 'mein-jahr-1.0.1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'pin.js', 'push.js', 'db.js', 'store.js', 'engine.js', 'media.js', 'backup.js', 'mediabunny.js', 'aac.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['morgenlicht', 'sommerabend', 'spieluhr', 'wellen', 'schneeflocken'].map(n => `musik/${n}.mp3`), ...Array.from({ length: 16 }, (_, i) => `demo/f${i}.jpg`), ...Array.from({ length: 6 }, (_, i) => `demo/v${i}.mp4`)];
self.addEventListener('install', e => e.waitUntil(caches.open(STAND).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('mein-jahr-') && k !== STAND) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'aktualisieren') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await (await caches.open(STAND)).match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); if (!hit) return fetch(e.request);
    const m = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('range') ?? ''); if (!m) return hit;
    const b = await hit.blob(), from = +m[1], to = Math.min(m[2] ? +m[2] : b.size - 1, b.size - 1);   // Safari verlangt Teilstücke für Ton
    if (from >= b.size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } });
    return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') ?? '', 'Content-Range': `bytes ${from}-${to}/${b.size}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
  })());
});
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('Mein Jahr', { body: 'Welchen Moment möchtest du heute festhalten? ❤️', icon: 'icons/icon-192.png', tag: 'taeglich', lang: 'de' })));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => { const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]; return w ? w.focus() : self.clients.openWindow('./'); })()); });
