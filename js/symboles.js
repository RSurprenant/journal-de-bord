// Symboles météo internationaux (OMM), redessinés en SVG dans une grille de 24.
const P = d => `<path d="${d}"/>`;
const pt = (x, y) => `<circle cx="${x}" cy="${y}" r="2.1" class="plein"/>`;
const vir = (x, y) => `<circle cx="${x}" cy="${y - 1}" r="1.8" class="plein"/><path d="M${x + 1.7} ${y - 1}q.2 3-2.7 4.6" stroke-width="1.4"/>`;
const eto = (x, y) => `<path d="M${x - 3} ${y}h6M${x - 1.5} ${y - 2.6}l3 5.2M${x + 1.5} ${y - 2.6}l-3 5.2" stroke-width="1.3"/>`;
// léger, léger continu, modéré intermittent, modéré continu, fort intermittent, fort continu
const D = [[[12, 12]], [[8, 12], [16, 12]], [[12, 8], [12, 16]], [[12, 7], [7.5, 16], [16.5, 16]], [[12, 5], [12, 12], [12, 19]], [[12, 5], [6, 12], [18, 12], [12, 19]]];
const serie = (nom, f, fem) => ['légère', 'légère continue', 'intermittente modérée', 'modérée continue', 'forte intermittente', 'forte continue']
  .map((q, i) => [`${nom} ${q}`, D[i].map(([x, y]) => f(x, y)).join('')]);
const averse = P('M7 13h10l-5 8z');
export const PRECIP = [
  ...serie('Pluie', pt), ...serie('Neige', eto), ...serie('Bruine', vir),
  ['Pluie et neige mêlées', pt(12, 7) + eto(12, 16)],
  ['Pluie verglaçante', P('M3 14c0-8 8-8 9-2s9 6 9-2') + pt(7.5, 13) + pt(16.5, 11)],
  ['Averse de pluie', pt(12, 7) + averse], ['Averse de neige', eto(12, 7) + averse],
  ['Grésil', P('M12 3l5 8H7zM7 13.5h10l-5 8z')],
  ['Grêle', `<path d="M12 3l5 8H7z" class="plein"/>` + P('M7 13.5h10l-5 8z')],
];
export const AUTRES = [
  ['Brouillard', P('M4 7h16M4 12h16M4 17h16')], ['Brume', P('M4 9h16M4 15h16')],
  ['Orage', P('M7 20V5h10l-6 7 7 6M18 13.5V18h-4.500')],
  ['Éclairs de chaleur', P('M14 4L7 12l9 6M16 13.500V18h-4.500')],
  ['Poudrerie', P('M3 13h17M16.500 9.500L20 13l-3.500 3.500M11 20V5M8 8l3-3 3 3')],
  ['Fumée', P('M6 20V9c0-4 5-4 5 0s5 4 5 0 4-3 4-3')],
];
export const NUAGES = [
  ['Stratus', P('M4 12h16')], ['Stratocumulus', P('M3 9h4c1 8 9 8 10 0h4')], ['Cumulus', P('M5 16h14c0-9-14-9-14 0z')],
  ['Cumulus congestus', P('M5 18h14c0-4-2-6-4-6 1-6-7-6-6 0-2 0-4 2-4 6z')],
  ['Cumulonimbus', P('M5 18h14c0-4-2-6-4-7L18 5H6l3 6c-2 1-4 3-4 7z')],
  ['Altostratus', P('M18 5L7 18h13')], ['Nimbostratus', P('M18 5L7 18h13M20.500 8L14 15.500h6')],
  ['Altocumulus', P('M4 9c0 8 8 8 8 0 0 8 8 8 8 0')], ['Altocumulus castellanus', P('M5 19h5L6 6l6 6 6-6-4 13h5')],
  ['Cirrus', P('M4 17h11c6 0 6-9 0-9')], ['Cirrostratus', P('M5 8c1-6 10-5 8 1-1 3-5 6-7 9h13')], ['Cirrocumulus', P('M4 10c-1-6 6-7 7-2 1-5 9-5 8 1-1 4-7 6-9 9h10')],
];
const O = '<circle cx="12" cy="12" r="8.500"/>';
export const CIEL = [
  ['0/8', 'Aucun nuage', O], ['1/8', '1/10 ou moins', O + P('M12 3.500v17')],
  ['2/8', '2 à 3/10', O + `<path class="plein" d="M12 12V3.500a8.500 8.500 0 0 1 8.500 8.500z"/>`],
  ['3/8', '4/10', O + `<path class="plein" d="M12 12V3.500a8.500 8.500 0 0 1 8.500 8.500z"/>` + P('M12 3.500v17')],
  ['4/8', '5/10', O + `<path class="plein" d="M12 3.500a8.500 8.500 0 0 1 0 17z"/>`],
  ['5/8', '6/10', O + `<path class="plein" d="M12 3.500a8.500 8.500 0 0 1 0 17z"/>` + P('M3.500 12H12')],
  ['6/8', '7 à 8/10', O + `<path class="plein" d="M12 12V3.500a8.500 8.500 0 1 1-8.500 8.500z"/>`],
  ['7/8', '9/10 ou plus', O + `<path class="plein" d="M10 3.700a8.500 8.500 0 0 0 0 16.600zM14 3.700a8.500 8.500 0 0 1 0 16.600z"/>`],
  ['8/8', 'Couvert', `<circle class="plein" cx="12" cy="12" r="8.500"/>`], ['Ciel caché', 'Brouillard, neige', O + P('M6 6l12 12M18 6L6 18')],
];
const TOUS = [...PRECIP, ...AUTRES, ...NUAGES].sort((a, b) => b[0].length - a[0].length);
const DIXIEMES = ['0/8', '1/8', '2/8', '2/8', '3/8', '4/8', '5/8', '6/8', '6/8', '7/8', '8/8'];
export function svg(corps) {
  const s = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="sym" aria-hidden="true">${corps}</svg>`, 'image/svg+xml').documentElement;
  return document.importNode(s, true);
}
/** Retrouve les symboles dans un texte libre (« Cumulus et un peu de Cirrus »). */
export function trouver(txt) {
  let t = ` ${txt.toLowerCase()} `; const l = [];
  for (const [n, c] of TOUS) { const i = t.search(new RegExp(`(?<![\\p{L}])${n.toLowerCase()}(?![\\p{L}])`, 'u')); if (i >= 0) { l.push([i, c]); t = t.slice(0, i) + '#'.repeat(n.length) + t.slice(i + n.length); } }
  const m = t.match(/(?<!\d)(\d{1,2})\/(8|10)(?!\d)/);
  const cle = m ? (m[2] === '8' ? `${m[1]}/8` : DIXIEMES[+m[1]]) : /ciel caché/.test(t) ? 'Ciel caché' : null;
  const o = CIEL.find(x => x[0] === cle); if (o) l.push([-1, o[2]]);
  return l.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
export const TENDANCES = [['↑', 'Hausse rapide'], ['↗', 'Hausse lente'], ['→', 'Stable'], ['↘', 'Baisse lente'], ['↓', 'Baisse rapide']];
export const VENTS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
export const BEAUFORT = [
  ['0', 'moins de 1', 'La fumée monte droit'], ['1', '1 à 5', 'La fumée dévie'], ['2', '6 à 11', 'On le sent au visage, les feuilles frémissent'],
  ['3', '12 à 19', 'Feuilles et brindilles bougent sans arrêt'], ['4', '20 à 28', 'Petites branches agitées, neige soulevée'], ['5', '29 à 38', 'Les petits arbres balancent'],
  ['6', '39 à 49', 'Grosses branches agitées, le vent siffle'], ['7', '50 à 61', 'Arbres entiers agités, marche pénible'], ['8', '62 à 74', 'Des rameaux cassent, marche très difficile'],
  ['9', '75 à 88', 'Des branches cassent'], ['10', '89 à 102', 'Arbres déracinés'], ['11', '103 à 117', 'Dégâts étendus'], ['12', '118 et plus', 'Dévastation'],
];
export const AEQ = [
  ['1', 'Facile. Route à proximité, soins à moins de 1 h'], ['2', 'Moyen. Route facile à atteindre, soins à moins de 6 h'],
  ['3', 'Difficile. Route difficile à atteindre, soins à moins de 12 h'], ['4', 'Très difficile. Route très difficile à atteindre, soins à plus de 12 h'],
];
