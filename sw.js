// Offline-Nutzung und Mitteilungen. Bei jeder neuen Fassung STAND erhöhen. Erinnerungen liegen woanders und bleiben unberührt.
const STAND = 'girlyapp-2.1.1';
// Jede Datei, die die App braucht. Fehlt hier eine, läuft sie ohne Internet nicht (test/huelle.cjs prüft das).
const in_ = (ordner, namen) => namen.split(' ').map(n => `${ordner}/${n}`);
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'manifest.webmanifest', ...in_('icons', 'icon-180.png icon-192.png icon-512.png'),
  ...in_('kern', 'start.js ui.js allgemein.js speicher.js sicherung.js archiv.js schutz.js pin.js symbol.js regal.js sticker.js papier.css schrift/pacifico.woff2 schrift/dynapuff.woff2 schrift/patrick-hand.woff2 schrift/nunito-600.woff2 schrift/nunito-800.woff2'), 'apps/liste.js',
  ...in_('apps/mein-jahr', 'kachel.js app.js style.css db.js store.js engine.js media.js book.js termine.js push.js mediabunny.js aac.js musik/morgenlicht.mp3 musik/sommerabend.mp3 musik/spieluhr.mp3 musik/wellen.mp3 musik/schneeflocken.mp3'),
  ...in_('apps/journal', 'kachel.js app.js seiten.js style.css'),
  ...in_('apps/bingo', 'kachel.js app.js karte.js ideen.js style.css'),
  ...in_('apps/dankbarkeit', 'kachel.js app.js style.css'),
];
self.addEventListener('install', e => e.waitUntil(caches.open(STAND).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (/^(mein-jahr|girlyapp)-/.test(k) && k !== STAND) await caches.delete(k); await self.clients.claim(); })()));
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
