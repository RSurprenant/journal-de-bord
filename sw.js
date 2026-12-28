// Toute l'app est copiée sur l'appareil. Changer VERSION à chaque publication.
const VERSION = '2.0.0', CACHE = `journal-${VERSION}`;
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/ui.js', 'js/ligne.js', 'js/store.js', 'js/calc.js', 'js/symboles.js', 'js/soleil.js', 'js/sync.js', 'js/trace.js', 'js/eau.js', 'vendor/firebase.js', 'js/magnetisme.js', 'js/pdf.js', 'vendor/pdf-lib.min.js', 'vendor/fontkit.umd.min.js', 'fonts/pdf-400.ttf', 'fonts/pdf-600.ttf', 'fonts/pdf-titre.ttf', 'icons/icone.svg', 'icons/icone-192.png', 'icons/icone-512.png',
  'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-500-normal.woff2', 'fonts/barlow-condensed-latin-600-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('journal-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('index.html'))) || fetch(e.request)));
});
