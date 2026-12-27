// Toute l'app est copiée sur l'appareil. À chaque publication : node outils/empreintes.mjs <version>
const VERSION = '1.3.2', CACHE = `journal-${VERSION}`;
const FICHIERS = {
  'css/app.css': '56be81b0645c63d5',
  'fonts/barlow-condensed-latin-500-normal.woff2': 'dc74cb43163e7bf3',
  'fonts/barlow-condensed-latin-600-normal.woff2': '19ab0af84e88287a',
  'fonts/barlow-latin-400-normal.woff2': '5b20bba5a57065d8',
  'fonts/barlow-latin-600-normal.woff2': '1b1776f7ffb13470',
  'fonts/pdf-400.ttf': '7b9650e8397ebef9',
  'fonts/pdf-600.ttf': '9057d1595d9e6938',
  'fonts/pdf-titre.ttf': '9faa45ef67230eb3',
  'icons/icone-192.png': 'ab39c5e01926b730',
  'icons/icone-512.png': 'd3117d64b15d3cf2',
  'icons/icone.svg': 'e993b53dcafc9197',
  'index.html': '87a035fb851a399d',
  'js/app.js': '605c06c916c25d16',
  'js/calc.js': '7e4f69fd4c9402df',
  'js/magnetisme.js': '24127f6b4d7f1084',
  'js/pdf.js': '9412839bde3be80c',
  'js/secours.js': '565127ab20b3e107',
  'js/soleil.js': '9f7dbc888904baf6',
  'js/store.js': 'f058e5d762637901',
  'js/symboles.js': 'f19c43d937d1e776',
  'js/ui.js': '0f80e8c482372e13',
  'manifest.webmanifest': '838370aa0e969715',
  'vendor/fontkit.umd.min.js': 'd8df561b9fba98e2',
  'vendor/pdf-lib.min.js': '278627f3a5e3efa9',
};
// Tout ou rien : si un seul fichier manque ou vient d'une autre version, l'ancienne version reste en place.
async function installer() {
  const lus = await Promise.all(Object.entries(FICHIERS).map(async ([f, attendu]) => {
    const r = await fetch(`${f}?v=${VERSION}`, { cache: 'reload' }); if (!r.ok) throw new Error(`${f} : ${r.status}`);
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer())), h = [...d].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
    if (h !== attendu) throw new Error(`${f} : version différente`); return [f, r];
  }));
  const c = await caches.open(CACHE); for (const [f, r] of lus) await c.put(f, r);
}
self.addEventListener('install', e => e.waitUntil(installer()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('journal-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.searchParams.has('verif')) return;
  e.respondWith(caches.open(CACHE).then(async c => (e.request.mode === 'navigate' ? await c.match('index.html') : await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
