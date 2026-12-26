// Écrit dans sw.js l'empreinte de chaque fichier. L'installation refuse un fichier qui n'est pas exactement de cette version.
// Usage : node outils/empreintes.mjs [nouvelle version] ; avec --verifier, signale seulement un écart.
import { readFileSync as lire, writeFileSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
const F = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'icons', 'vendor', 'fonts'].flatMap(d => readdirSync(d).filter(f => /\.(css|js|svg|png|woff2|ttf)$/.test(f)).map(f => `${d}/${f}`))].filter(f => !/barlow-latin-(500|700)|condensed-latin-(400|700)/.test(f)).sort();
const o = Object.fromEntries(F.map(f => [f, createHash('sha256').update(lire(f)).digest('hex').slice(0, 16)])), sw = lire('sw.js', 'utf8'), a = process.argv[2];
let n = sw.replace(/const FICHIERS = \{[\s\S]*?\n\};/, `const FICHIERS = {\n${Object.entries(o).map(([k, v]) => `  '${k}': '${v}',`).join('\n')}\n};`);
if (a === '--verifier') { if (n !== sw) { console.error('sw.js n’est pas à jour : lancer node outils/empreintes.mjs'); process.exit(1); } }
else { if (a) n = n.replace(/VERSION = '[^']+'/, `VERSION = '${a}'`); writeFileSync('sw.js', n); console.log(F.length, 'fichiers', n.match(/VERSION = '([^']+)'/)[1]); }
