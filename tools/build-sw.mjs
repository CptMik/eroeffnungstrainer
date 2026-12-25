// Schreibt sw.js neu: Dateiliste und Version (Prüfsumme). Nach jeder Änderung ausführen.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const dirs = ['css', 'data', 'icons', 'js', 'vendor'];
export const files = ['index.html', 'manifest.webmanifest', ...dirs.flatMap((d) => readdirSync(new URL(d + '/', root)).filter((f) => !f.endsWith('LICENSE')).sort().map((f) => `${d}/${f}`))];
export function build() {
  const h = createHash('sha256');
  for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
  return `// Automatisch erzeugt von tools/build-sw.mjs
const CACHE = 'eroeffnung-${h.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(['./', ...files], null, 1)};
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
`;
}
if (process.argv[1] === new URL(import.meta.url).pathname) { writeFileSync(new URL('sw.js', root), build()); console.log(files.length, 'Dateien'); }
