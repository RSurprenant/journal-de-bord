// Coordonnées écrites librement -> lat/long, et heures du soleil (méthode NOAA). Tout se fait hors ligne.
const rad = Math.PI / 180, A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F), K0 = 0.9996, EP2 = E2 / (1 - E2);
const BANDES = 'CDEFGHJKLMNPQRSTUVWX';
function depuisUtm(zone, est, nord, sud) {
  const x = est - 500000, y = sud ? nord - 1e7 : nord, M = y / K0, mu = M / (A * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, C = EP2 * c * c, N = A / Math.sqrt(1 - E2 * s * s), R = A * (1 - E2) / (1 - E2 * s * s) ** 1.5, D = x / (N * K0);
  const lat = p - (N * Math.tan(p) / R) * (D ** 2 / 2 - (5 + 3 * t + 10 * C - 4 * C * C - 9 * EP2) * D ** 4 / 24 + (61 + 90 * t + 298 * C + 45 * t * t - 252 * EP2 - 3 * C * C) * D ** 6 / 720);
  const lon = (D - (1 + 2 * t + C) * D ** 3 / 6 + (5 - 2 * C + 28 * t - 3 * C * C + 8 * EP2 + 24 * t * t) * D ** 5 / 120) / c;
  return [lat / rad, lon / rad + (zone - 1) * 6 - 177];
}
/** Texte UTM complet, comme dans le guide : « 19U 554 800 E, 5 702 200 N ». */
export function versUtm(lat, lon) {
  const zone = Math.floor((lon + 180) / 6) + 1, p = lat * rad, s = Math.sin(p), c = Math.cos(p), N = A / Math.sqrt(1 - E2 * s * s), T = Math.tan(p) ** 2, C = EP2 * c * c, a = (lon - ((zone - 1) * 6 - 177)) * rad * c;
  const M = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * p - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * p) + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * p) - (35 * E2 ** 3 / 3072) * Math.sin(6 * p));
  const est = K0 * N * (a + (1 - T + C) * a ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP2) * a ** 5 / 120) + 500000;
  let nord = K0 * (M + N * Math.tan(p) * (a * a / 2 + (5 - T + 9 * C + 4 * C * C) * a ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * EP2) * a ** 6 / 720)); if (lat < 0) nord += 1e7;
  const g = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
  return `${zone}${BANDES[Math.min(19, Math.max(0, Math.floor((lat + 80) / 8)))]} ${g(est)} E, ${g(nord)} N`;
}
/** Latitude et longitude en degrés et minutes décimales, le format des communications de sauvetage. */
export function versLatLong([la, lo]) {
  const f = (v, p, n) => { let d = Math.floor(Math.abs(v)), m = Math.round((Math.abs(v) - d) * 6e3) / 100; if (m >= 60) { d++; m = 0; } return `${d}° ${m.toFixed(2).padStart(5, '0').replace('.', ',')}' ${v < 0 ? n : p}`; };
  return `${f(la, 'N', 'S')}, ${f(lo, 'E', 'O')}`;
}
export const estUtm = t => /^\s*\d{1,2}\s*[C-HJ-NP-X][\s,\d]/i.test(t);
const valide = (la, lo) => (Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null);
/** null si le texte ne donne pas une position complète (ex. « 574 032 », sans zone). */
export function parseCoord(txt) {
  const s = String(txt || '').trim().toUpperCase().replace(/[−–]/g, '-').replace(/[’′]/g, "'").replace(/[”″]|''/g, '"');
  let m = s.match(/^(\d{1,2})\s*([C-HJ-NP-X])[\s,]*([\d ]+?)\s*M?\s*E[\s,;]*([\d ]+?)\s*M?\s*N$/) || s.match(/^(\d{1,2})\s*([C-HJ-NP-X])\s+(0?\d{6})[\s,;]+(\d{6,7})$/);
  if (m) {
    const z = +m[1], e = +m[3].replace(/ /g, ''), n = +m[4].replace(/ /g, '');
    return z >= 1 && z <= 60 && e >= 100000 && e <= 900000 && n <= 1e7 ? depuisUtm(z, e, n, m[2] < 'N') : null;
  }
  const signe = (v, l) => (/[SOW]/.test(l || '') ? -Math.abs(v) : v);
  m = s.match(/^([+-]?\d{1,2}[.,]\d+)\s*°?\s*([NS])?\s*[,;]?\s*([+-]?\d{1,3}[.,]\d+)\s*°?\s*([EOW])?$/);
  if (m) {
    if (!m[4] && !/^[+-]/.test(m[3])) return null; // longitude sans signe ni lettre : est ou ouest ?
    return valide(signe(parseFloat(m[1].replace(',', '.')), m[2]), signe(parseFloat(m[3].replace(',', '.')), m[4]));
  }
  const dms = `(\\d{1,3})\\s*°\\s*(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*'\\s*)?(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*"\\s*)?`;
  m = s.match(new RegExp(`^${dms}([NS])[\\s,;]*${dms}([EOW])$`));
  if (!m) return null;
  const d = i => +m[i] + parseFloat((m[i + 1] || '0').replace(',', '.')) / 60 + parseFloat((m[i + 2] || '0').replace(',', '.')) / 3600;
  return valide(signe(d(1), m[4]), signe(d(5), m[8]));
}
// Positions approximatives : suffisant pour le soleil (0,25° de longitude = 1 minute), pas pour naviguer.
const LIEUX = [
  ['Gaspé', 48.83, -64.48], ['Forillon', 48.86, -64.32], ['Percé', 48.52, -64.21], ['Douglastown', 48.77, -64.38], ['Puddingstone', 48.77, -64.4], ['Saint-Majorique', 48.88, -64.55], ['Pesaq', 48.88, -64.55],
  ['Chandler', 48.35, -64.68], ['Murdochville', 48.96, -65.5], ['Mont Porphyre', 48.96, -65.5], ['Mont-Saint-Pierre', 49.22, -65.8], ['Marsoui', 49.21, -66.06], ['Sainte-Anne-des-Monts', 49.12, -66.49],
  ['Mont Albert', 48.92, -66.18], ['Ernest-Laforce', 48.95, -66.05], ['Hog’s Back', 48.9, -66.1], ['Mines Madeleine', 49, -66], ['Mont Jacques-Cartier', 48.99, -65.94], ['Mont Lyall', 48.8, -66.1], ['Vallières-de-Saint-Réal', 48.85, -66],
  ['Parc de la Gaspésie', 48.95, -66.1], ['Parc national de la Gaspésie', 48.95, -66.1], ['Chic-Chocs', 48.9, -66.3], ['Réserve faunique de Matane', 48.7, -66.95], ['Matane', 48.85, -67.53], ['Carleton', 48.1, -66.13], ['New Richmond', 48.16, -65.86], ['Bonaventure', 48.05, -65.49],
  ['Gaspésie', 48.8, -65.6], ['Rimouski', 48.45, -68.52], ['Charlevoix', 47.65, -70.3], ['Saguenay', 48.43, -71.07], ['Monts Groulx', 51.55, -68.05], ['Uapishka', 51.55, -68.05], ['Îles-de-la-Madeleine', 47.38, -61.87], ['Mont-Tremblant', 46.21, -74.58], ['Montréal', 45.5, -73.57],
];
const plat = s => ` ${s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
const TRIES = LIEUX.map(l => [plat(l[0]), ...l]).sort((a, b) => b[0].length - a[0].length);
export const lieuConnu = txt => { const t = plat(String(txt || '')), l = TRIES.find(x => t.includes(x[0])); return l ? { nom: l[1], pos: [l[2], l[3]] } : null; };

/** angle : 90,833 = lever et coucher ; 96 = aube et crépuscule civils.
 * { lever, coucher } en Date, ou null si le soleil ne se lève ou ne se couche pas ce jour-là. */
export function soleil(iso, [lat, lon], angle = 90.833) {
  const [a, m, j] = iso.split('-').map(Number), minuit = Date.UTC(a, m - 1, j), sin = d => Math.sin(d * rad), cos = d => Math.cos(d * rad);
  const calc = (min, sens) => {
    const T = ((minuit + min * 6e4) / 864e5 + 2440587.5 - 2451545) / 36525, L = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360, G = 357.52911 + T * (35999.05029 - 0.0001537 * T), e = 0.016708634 - T * 0.000042037;
    const c = sin(G) * (1.914602 - T * 0.004817) + sin(2 * G) * 0.019993 + sin(3 * G) * 0.000289, om = 125.04 - 1934.136 * T, la = L + c - 0.00569 - 0.00478 * sin(om), ob = 23.439291 - 0.0130042 * T + 0.00256 * cos(om);
    const dec = Math.asin(sin(ob) * sin(la)), y = Math.tan(ob * rad / 2) ** 2;
    const eq = 4 / rad * (y * sin(2 * L) - 2 * e * sin(G) + 4 * e * y * sin(G) * cos(2 * L) - y * y / 2 * sin(4 * L) - 1.25 * e * e * sin(2 * G));
    const H = cos(angle) / (cos(lat) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec);
    return Math.abs(H) > 1 ? NaN : 720 - 4 * lon - eq + sens * 4 * Math.acos(H) / rad;
  };
  const vers = s => { let t = 720 - 4 * lon; for (let i = 0; i < 4; i++) t = calc(t, s); return t; };
  const l = vers(-1), c = vers(1); return isNaN(l) || isNaN(c) ? null : { lever: new Date(minuit + l * 6e4), coucher: new Date(minuit + c * 6e4) };
}
