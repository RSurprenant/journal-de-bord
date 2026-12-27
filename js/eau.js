// Marées, lune et échelles pour les sorties sur l'eau.
const API = 'https://api-iwls.dfo-mpo.gc.ca/api/v1/', sansAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const LICENCE = 'https://www.tides.gc.ca/en/licence-agreement', TABLES = 'https://tides.gc.ca/en/stations';
async function demander(chemin) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), 25000);
  try { const r = await fetch(API + chemin, { signal: a.signal }); if (!r.ok) throw new Error(`le service a répondu ${r.status}`); return await r.json(); }
  catch (e) { throw new Error(!navigator.onLine ? 'pas de réseau' : e.name === 'AbortError' ? 'le service ne répond pas' : e.message === 'Failed to fetch' ? 'le service est inaccessible' : e.message); }
  finally { clearTimeout(t); }
}
let stations;
export const chargerStations = () => stations ??= demander('stations?time-series-code=wlp-hilo').then(l => l.map(s => ({ id: s.id, nom: s.officialName, code: s.code, pos: [s.latitude, s.longitude] })), e => { stations = null; throw e; });
export function chercher(l, texte, pos) {
  const q = sansAccent(texte.trim()), d = s => (pos ? Math.hypot((s.pos[0] - pos[0]) * 111.2, (s.pos[1] - pos[1]) * 111.3 * Math.cos(pos[0] * Math.PI / 180)) : null);
  return l.filter(s => !q || sansAccent(s.nom).includes(q) || s.code === q).map(s => ({ ...s, km: d(s) })).sort((a, b) => (pos ? a.km - b.km : a.nom.localeCompare(b.nom, 'fr'))).slice(0, 8);
}
/** Pleines et basses mers entre deux Date, par tranches de 6 jours : [[ms, mètres, révisée]] */
export async function telecharger(id, de, a) {
  const l = [], z = d => new Date(d).toISOString().slice(0, 19) + 'Z';
  for (let t = +de; t < +a; t += 6 * 864e5) for (const x of await demander(`stations/${id}/data?time-series-code=wlp-hilo&from=${z(t)}&to=${z(Math.min(+a, t + 6 * 864e5))}`)) { const ms = Date.parse(x.eventDate); if (Number.isFinite(ms) && Number.isFinite(x.value) && !l.some(y => y[0] === ms)) l.push([ms, x.value, x.reviewed ? 1 : 0]); }
  return l.sort((x, y) => x[0] - y[0]);
}
/** Ajoute 'PM' ou 'BM' en comparant aux voisines. */
export const nommer = l => l.map(([ms, v], i) => { const p = l[i - 1], n = l[i + 1], ref = p && n ? (p[1] + n[1]) / 2 : (p || n)?.[1]; return { ms, v, type: ref === undefined ? '' : v >= ref ? 'PM' : 'BM' }; });

/** Écart lune-soleil en degrés (0 nouvelle, 180 pleine), termes principaux de Meeus. */
export function elongation(ms) {
  const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525, r = Math.PI / 180, s = x => Math.sin(x * r);
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const e = D + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + 0.658314 * s(2 * D) + 0.213618 * s(2 * m) - 0.185116 * s(M) - 0.114332 * s(2 * F) + 0.058793 * s(2 * D - 2 * m) + 0.057066 * s(2 * D - M - m) + 0.053322 * s(2 * D + m) + 0.045758 * s(2 * D - M) - 0.040923 * s(M - m) - 0.03472 * s(D) - 0.030383 * s(M + m) - 1.914602 * s(M) - 0.019993 * s(2 * M);
  return ((e % 360) + 360) % 360;
}
/** Phase pour une journée locale : une phase principale est nommée le jour où elle a lieu. */
export function lune(iso) {
  const [a, m, j] = iso.split('-').map(Number), e0 = elongation(+new Date(a, m - 1, j)), e1 = elongation(+new Date(a, m - 1, j + 1)), passe = x => ((x - e0 + 360) % 360) < ((e1 - e0 + 360) % 360);
  const nom = passe(0) ? 'Nouvelle lune' : passe(90) ? 'Premier quartier' : passe(180) ? 'Pleine lune' : passe(270) ? 'Dernier quartier' : e0 < 90 ? 'Premier croissant' : e0 < 180 ? 'Gibbeuse croissante' : e0 < 270 ? 'Gibbeuse décroissante' : 'Dernier croissant';
  return `${nom}, ${Math.round((1 - Math.cos((e0 + e1 + (e1 < e0 ? 360 : 0)) / 2 * Math.PI / 180)) * 50)} % éclairée`;
}
export const ETAT_MER = [['Calme', '0 m'], ['Ridée', 'moins de 0,1 m'], ['Belle', '0,1 à 0,5 m'], ['Peu agitée', '0,5 à 1,25 m'], ['Agitée', '1,25 à 2,5 m'], ['Forte', '2,5 à 4 m'], ['Très forte', '4 à 6 m'], ['Grosse', '6 à 9 m'], ['Très grosse', '9 à 14 m'], ['Énorme', 'plus de 14 m']];
export const CLASSES = [['I', 'Facile. Petites vagues, passage évident'], ['II', 'Débutant. Passages larges, quelques manœuvres'], ['III', 'Intermédiaire. Vagues irrégulières, manœuvres précises, reconnaissance utile'], ['IV', 'Avancé. Puissant et technique, reconnaissance nécessaire'], ['V', 'Expert. Long, violent, conséquences graves'], ['VI', 'Extrême. À la limite du possible']];
