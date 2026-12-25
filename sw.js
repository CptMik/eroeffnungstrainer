// Automatisch erzeugt von tools/build-sw.mjs
const CACHE = 'eroeffnung-0f5adac040c5';
const FILES = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "css/app.css",
 "data/analysis.js",
 "data/repertoire.js",
 "data/stories.js",
 "icons/icon-180.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "js/app.js",
 "js/board.js",
 "js/book.js",
 "js/game.js",
 "js/pieces.js",
 "js/sound.js",
 "js/store.js",
 "js/trainer.js",
 "vendor/chess.js",
 "vendor/montserrat.woff2"
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('eroeffnung-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
