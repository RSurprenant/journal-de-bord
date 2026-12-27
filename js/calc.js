// Lecture de texte libre et calculs. Règle : si un texte n'est pas clairement un nombre,
// on renvoie null et on ne calcule rien. On ne devine jamais.
const NUM = '(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+)(?:[.,](\\d+))?';
const toNum = (i, d) => parseFloat(i.replace(/[ \u00a0\u202f]/g, '') + (d ? '.' + d : ''));

/** Distance en mètres. defaut : 'm' ou 'km', l'unité affichée dans l'étiquette du champ. */
export function parseDist(txt, defaut = 'm') {
  const m = String(txt || '').trim().toLowerCase().match(new RegExp(`^[+±~]?\\s*${NUM}\\s*(km|m)?$`));
  if (!m) return null;
  const n = toNum(m[1], m[2]);
  if (m[3]) {
    if (m[3] === 'm' && m[2] && m[2].length === 3) return null; // « 4,500 m » : ambigu
    return m[3] === 'km' ? n * 1000 : n;
  }
  if (defaut === 'm') return (n < 50 && n !== 0) || m[2] ? null : n; // « 4,5 » sans unité : ambigu
  return n > 200 ? null : n * 1000;
}
/** Dénivelé en mètres, toujours positif. */
export function parseDeniv(txt) {
  const m = String(txt || '').trim().toLowerCase().match(new RegExp(`^[+\\-−–±~]?\\s*${NUM}\\s*m?$`));
  return m ? toNum(m[1], m[2]) : null;
}
/** Durée en minutes. */
export function parseDuree(txt) {
  const s = String(txt || '').trim().toLowerCase();
  let m = s.match(/^(\d{1,2})\s*(?:h|:)\s*(?:(\d{1,2})\s*(?:min|m)?)?$/);
  if (m) return +(m[2] || 0) < 60 ? +m[1] * 60 + +(m[2] || 0) : null;
  m = s.match(/^(\d{1,2})[.,](\d+)\s*h$/);
  if (m) return Math.round(parseFloat(m[1] + '.' + m[2]) * 60);
  m = s.match(/^(\d{1,3})\s*(min|m)?$/);
  if (m) return m[2] || +m[1] >= 10 ? +m[1] : null; // « 2 » : heures ou minutes ?
  return null;
}
/** Heure en minutes depuis minuit. */
export function parseHeure(txt) {
  const s = String(txt || '').trim().toLowerCase();
  const m = s.match(/^(\d{1,2})\s*(?:h|:|\s)\s*(\d{2})?$/) || s.match(/^(\d{1,2})h$/) || s.match(/^(\d{2})(\d{2})$/);
  if (!m) return null;
  const h = +m[1], mi = +(m[2] || 0);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}
const p2 = n => String(n).padStart(2, '0');
export const fmtHeure = min => `${Math.floor(min / 60) % 24} h ${p2(Math.round(min) % 60)}`;
export const fmtDuree = min => (min = Math.round(min), min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${p2(min % 60)}`);
export const fmtNum = (n, dec = 0) => n.toFixed(dec).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d)(?=,|$))/g, '\u00a0');
export const fmtKm = m => fmtNum(m / 1000, 1) + ' km';

// ---- Dates (jour, mois, année comme sur le papier)
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const sansAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const deIso = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j, 12); };
export const plusJours = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const ecartJours = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
export function parseDate(txt, now = new Date()) {
  const s = sansAccent(String(txt || '').trim().toLowerCase())
    .replace(/^(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)\s+(?:le\s+)?/, '').replace(/^1er/, '1');
  const auj = iso(now);
  if (/^aujourd.?hui$/.test(s)) return auj;
  if (s === 'demain') return plusJours(auj, 1);
  if (s === 'hier') return plusJours(auj, -1);
  let a, m, j, r;
  if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [a, m, j] = [+r[1], +r[2], +r[3]];
  else if ((r = s.match(/^(\d{1,2})[ \/.\-](\d{1,2})[ \/.\-](\d{4}|\d{2})$/))) [j, m, a] = [+r[1], +r[2], +r[3]];
  else if ((r = s.match(/^(\d{1,2})\s+([a-z]{3,9})\.?(?:\s+(\d{4}|\d{2}))?$/))) {
    const c = MOIS.map(sansAccent).filter(x => x.startsWith(r[2]));
    if (c.length !== 1) return null;
    [j, m, a] = [+r[1], MOIS.map(sansAccent).indexOf(c[0]) + 1, r[3] ? +r[3] : now.getFullYear()];
  } else return null;
  if (a < 100) a += 2000;
  const d = new Date(a, m - 1, j, 12);
  return d.getMonth() === m - 1 && d.getDate() === j ? iso(d) : null;
}
export function fmtDate(s, court) {
  const d = deIso(s), j = d.getDate() === 1 ? '1er' : d.getDate();
  return court ? `${j} ${MOIS[d.getMonth()]}` : `${JOURS[d.getDay()]} ${j} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

// ---- Itinéraire
const ecart = (a, b) => (b - a + 1440) % 1440;
/**
 * segs : [{distance,dplus,dmoins,estime,reel,arrivee,reparti}] (texte), jour : {depart,dinerDebut,dinerFin}
 * Le temps de déplacement réel exclut le dîner et les arrêts notés, comme dans la formule du guide.
 */
export function itineraire(segs, jour) {
  const dep = parseHeure(jour.depart), d1 = parseHeure(jour.dinerDebut), d2 = parseHeure(jour.dinerFin);
  const res = []; let ref = dep;
  for (const s of segs) {
    const arr = parseHeure(s.arrivee); let calc = null, depuis = ref;
    if (arr !== null && ref !== null) {
      calc = ecart(ref, arr);
      if (d1 !== null && d2 !== null && ecart(d1, d2) < 360) {
        const a = ecart(ref, d1), b = a + ecart(d1, d2);
        // dîner commencé avant de repartir (heure de départ notée au milieu du dîner)
        const avant = a > 720 ? a - 1440 : a, fin = avant + (b - a);
        calc -= Math.max(0, Math.min(calc, fin) - Math.max(0, avant));
      }
      if (calc > 1080) calc = null; // heures dans le désordre : on ne calcule pas
    }
    const est = String(s.estime || '').trim() ? parseDuree(s.estime) : s.estimeAuto ?? null, ecrit = String(s.reel || '').trim();
    res.push({ calc, reel: ecrit ? parseDuree(ecrit) : calc, est, arr, depuis, eta: ref !== null && est !== null ? ref + est : null });
    ref = parseHeure(s.reparti) ?? (String(s.reparti || '').trim() ? null : arr);
  }
  const somme = (f, vide) => {
    let t = 0, n = 0, flou = 0;
    segs.forEach((s, i) => { const v = f(s, i); if (v === null) { if (!vide(s)) flou++; } else { t += v; n++; } });
    return { t, n, flou };
  };
  const v = k => s => !String(s[k] || '').trim();
  return {
    segs: res,
    distance: somme(s => parseDist(s.distance), v('distance')),
    dplus: somme(s => parseDeniv(s.dplus), v('dplus')),
    dmoins: somme(s => parseDeniv(s.dmoins), v('dmoins')),
    estime: somme((s, i) => res[i].est, v('estime')),
    reel: somme((s, i) => res[i].reel, s => v('reel')(s) && v('arrivee')(s)),
  };
}
export const vitesse = (metres, min) => (metres > 0 && min > 0 ? metres / 1000 / (min / 60) : null);

// ---- Relevés météo : 0 h à 6 h appartient à la « Nuit » de la veille
export function periode(heure, dateReleve, dateJour) {
  const m = parseHeure(heure);
  if (m === null) return 'Sans heure claire';
  if (m >= 360) return m < 720 ? 'Matin' : m < 1080 ? 'Après-midi' : 'Soir';
  return dateReleve && dateReleve === dateJour ? 'Avant l’aube' : 'Nuit';
}

// ---- Temps estimé : règle du guide (vitesse selon le terrain, + 1 h par 330 m de montée, + 20 min par 330 m de descente)
export const parseVitesse = t => { const m = String(t || '').trim().match(/^(\d{1,2}(?:[.,]\d+)?)\s*(?:km\/h)?$/i), n = m && parseFloat(m[1].replace(',', '.')); return n > 0 && n <= 15 ? n : null; };
/** Vide : valeur par défaut. Texte pas clair : null, donc aucun calcul. */
export const parseRythme = (t, defaut) => { const s = String(t || '').trim(), m = s.match(/^(\d{1,3})\s*(?:min)?$/i); return !s ? defaut : m ? +m[1] : null; };
export const parsePourcent = t => { const s = String(t || '').trim(), m = s.match(/^\+?\s*(\d{1,2})\s*%?$/); return !s ? 0 : m ? +m[1] : null; };
export function estimer({ distance, dplus = 0, dmoins = 0, vitesse, montee = 60, descente = 20, pct = 0 }) {
  if ([distance, dplus, dmoins, vitesse, montee, descente, pct].some(x => x === null || x === undefined)) return null;
  return Math.max(5, Math.round((distance / 1000 * (1 + pct / 100) / vitesse * 60 + dplus / 330 * montee + dmoins / 330 * descente) / 5) * 5);
}
/** Vitesse de base que les temps réels impliquent, une fois montée et descente retirées. */
export function vitesseDeduite({ distance, dplus, dmoins, reel, montee, descente, pct }) {
  if ([montee, descente, pct].includes(null)) return null;
  const t = reel - dplus / 330 * montee - dmoins / 330 * descente; return distance > 0 && t > 0 ? distance / 1000 * (1 + pct / 100) / (t / 60) : null;
}
// ---- Tendances, selon les seuils du guide
export const parseTemp = t => { const m = String(t || '').trim().replace(/[−–]/, '-').match(/^([+-]?\d{1,2}(?:[.,]\d+)?)\s*(?:°\s*C?)?$/i); return m ? parseFloat(m[1].replace(',', '.')) : null; };
export function parsePression(t) {
  const m = String(t || '').trim().match(/^(\d{2,4}(?:[.,]\d+)?)\s*(hpa|mbar|mb|kpa)?$/i); if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.')), h = /kpa/i.test(m[2] || '') || (!m[2] && n < 110) ? n * 10 : n; return h >= 500 && h <= 1090 ? h : null;
}
/** seuils : [stable sous x par 3 h, rapide au-dessus de y par 3 h] */
export function tendance(avant, apres, minutes, [stable, rapide]) {
  if (avant === null || apres === null || minutes < 30 || minutes > 720) return null;
  const d = Math.round((apres - avant) / minutes * 180 * 100) / 100, a = Math.abs(d);
  return a < stable ? '→' : a <= rapide ? (d > 0 ? '↗' : '↘') : d > 0 ? '↑' : '↓';
}
export const SEUILS = { temp: [1, 5], pression: [1, 6] };

// ---- Sur l'eau
/** Courant en km/h : « +2 » aide, « -2 » ralentit. Vide : 0. Sans signe : ambigu. */
export const parseCourant = t => { const s = String(t || '').trim().replace(/[−–]/, '-'), m = s.match(/^([+-]\d{1,2}(?:[.,]\d+)?|0)\s*(?:km\/h)?$/i); return !s ? 0 : m ? parseFloat(m[1].replace(',', '.')) : null; };
export function estimerEau({ distance, vitesse, courant = 0, pct = 0 }) {
  if ([distance, vitesse, courant, pct].some(x => x === null) || vitesse + courant < 0.3) return null; // on n'avance plus : pas d'estimation
  return Math.max(5, Math.round(distance / 1000 * (1 + pct / 100) / (vitesse + courant) * 60 / 5) * 5);
}
/** Portage : 3 trajets = une charge, retour à vide, deuxième charge. La montée du retour est la descente de l'aller. */
export function estimerPortage({ distance, dplus = 0, dmoins = 0, trajets = 1, ...o }) {
  if (!Number.isInteger(trajets) || trajets < 1 || trajets > 9 || distance === null || dplus === null || dmoins === null) return null;
  const a = Math.ceil(trajets / 2), r = trajets - a; return estimer({ ...o, distance: distance * trajets, dplus: dplus * a + dmoins * r, dmoins: dmoins * a + dplus * r });
}
