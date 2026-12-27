// Lecture d'un tracé GPX ou CalTopo (GeoJSON) et découpage en segments. Tout se fait sur l'appareil.
const rad = Math.PI / 180, A = 6378137, E2 = 0.00669437999;
/** Distance en mètres entre deux points proches [lat, lon], sur l'ellipsoïde WGS84. */
export function dist(p, q) {
  const m = (p[0] + q[0]) / 2 * rad, w = 1 - E2 * Math.sin(m) ** 2, N = A / Math.sqrt(w), M = A * (1 - E2) / w ** 1.5;
  let dl = q[1] - p[1]; if (dl > 180) dl -= 360; else if (dl < -180) dl += 360;
  return Math.hypot((q[0] - p[0]) * rad * M, dl * rad * N * Math.cos(m));
}
/** Direction générale en degrés vrais. */
export function cap(p, q) {
  const a = p[0] * rad, b = q[0] * rad, d = (q[1] - p[1]) * rad;
  return (Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / rad + 360) % 360;
}
const num = v => (v === '' || v == null || !isFinite(+v) ? null : +v), bon = p => p[0] !== null && p[1] !== null && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
/** Renvoie { lignes: [{ nom, pts: [[lat, lon, alt|null]] }], reperes: [{ nom, p }] } */
export function lire(texte) {
  const r = { lignes: [], reperes: [] }, t = texte.replace(/^\uFEFF/, '').trimStart();
  if (t[0] === '{') {
    let j; try { j = JSON.parse(t); } catch { throw new Error('Ce fichier est abîmé ou incomplet.'); }
    const pt = c => [num(c[1]), num(c[0]), num(c[2])];
    for (const f of j.features || (j.type === 'Feature' ? [j] : [])) {
      const g = f?.geometry, n = String(f?.properties?.title || f?.properties?.name || '').trim(); if (!g) continue;
      if (g.type === 'Point') r.reperes.push({ nom: n, p: pt(g.coordinates) });
      else if (g.type === 'LineString') r.lignes.push({ nom: n, pts: g.coordinates.map(pt) });
      else if (g.type === 'MultiLineString') r.lignes.push({ nom: n, pts: g.coordinates.flat().map(pt) });
    }
  } else if (/<gpx[\s>]/i.test(t.slice(0, 4000))) {
    const d = new DOMParser().parseFromString(t, 'text/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('Ce fichier GPX est abîmé ou incomplet.');
    const tous = (e, n) => [...e.getElementsByTagNameNS('*', n)], fils = (e, n) => [...e.children].find(x => x.localName === n)?.textContent.trim() || '';
    const pt = e => [num(e.getAttribute('lat')), num(e.getAttribute('lon')), num(fils(e, 'ele'))];
    for (const e of tous(d, 'wpt')) r.reperes.push({ nom: fils(e, 'name'), p: pt(e) });
    for (const e of tous(d, 'trk')) r.lignes.push({ nom: fils(e, 'name'), pts: tous(e, 'trkpt').map(pt) });
    for (const e of tous(d, 'rte')) { const l = tous(e, 'rtept'); r.lignes.push({ nom: fils(e, 'name'), pts: l.map(pt) }); for (const x of l) if (fils(x, 'name')) r.reperes.push({ nom: fils(x, 'name'), p: pt(x) }); }
  } else throw new Error('Format non reconnu. Exporte ton tracé en GPX, ou en GeoJSON depuis CalTopo.');
  r.lignes = r.lignes.map(l => ({ ...l, pts: l.pts.filter(bon) })).filter(l => l.pts.length > 1); r.reperes = r.reperes.filter(x => bon(x.p));
  if (!r.lignes.length) throw new Error('Aucun tracé dans ce fichier : il faut une ligne, pas seulement des repères.');
  // CalTopo écrit parfois 0 partout quand il n'a pas l'altitude
  for (const l of r.lignes) if (l.pts.every(p => !p[2])) l.pts.forEach(p => { p[2] = null; });
  return r;
}
/** Points de passage dans l'ordre du tracé. Un repère compte s'il est à moins de seuil mètres ; un aller-retour le donne deux fois. */
export function passages(pts, reperes, seuil = 100) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const fin = cum.at(-1), l = []; let loin = 0;
  for (const r of reperes) {
    let cour = null, vus = 0; const fermer = () => { if (cour) { l.push({ nom: r.nom || 'Repère', s: cour.s, retour: vus > 0 }); vus++; cour = null; } };
    for (let i = 1; i < pts.length; i++) {
      const long = cum[i] - cum[i - 1], ky = dist([r.p[0], r.p[1]], [r.p[0] + .001, r.p[1]]) / .001, kx = dist([r.p[0], r.p[1]], [r.p[0], r.p[1] + .001]) / .001;
      const ax = (pts[i - 1][1] - r.p[1]) * kx, ay = (pts[i - 1][0] - r.p[0]) * ky, bx = (pts[i][1] - r.p[1]) * kx, by = (pts[i][0] - r.p[0]) * ky, n = (bx - ax) ** 2 + (by - ay) ** 2;
      const u = n ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / n)) : 0, d = Math.hypot(ax + u * (bx - ax), ay + u * (by - ay)), s = cum[i - 1] + u * long;
      if (d > seuil) { if (cour && s - cour.s > 200) fermer(); } else if (!cour || d < cour.d) cour = { d, s };
    }
    fermer(); if (!vus) loin++;
  }
  // un repère au bout du tracé donne son nom au départ ou à l'arrivée
  const bout = (s, nom) => { const i = l.findIndex(x => Math.abs(x.s - s) < 60); return i >= 0 ? { ...l.splice(i, 1)[0], s } : { nom, s, bout: true }; };
  const a = bout(0, 'Début du tracé'), b = bout(fin, 'Fin du tracé'); l.sort((x, y) => x.s - y.s);
  return { points: [a, ...l, b], cum, loin };
}
/** Position interpolée à s mètres du début. */
export function position(pts, cum, s) {
  let i = cum.findIndex(c => c >= s); if (i <= 0) return pts[i < 0 ? pts.length - 1 : 0];
  const u = cum[i] === cum[i - 1] ? 0 : (s - cum[i - 1]) / (cum[i] - cum[i - 1]), a = pts[i - 1], b = pts[i], k = n => a[n] + u * (b[n] - a[n]);
  return [k(0), k(1), a[2] === null || b[2] === null ? null : k(2)];
}
/** Montée et descente cumulées. seuil : variations plus petites ignorées, sinon le bruit d'un GPS gonfle le total. */
export function denivele(alts, seuil = 5) {
  if (alts.length < 2 || alts.some(a => a === null)) return null;
  let bas = alts[0], haut = alts[0], ref = alts[0], sens = 0, p = 0, m = 0;
  for (const a of alts) {
    if (sens >= 0 && a > haut) haut = a; if (sens <= 0 && a < bas) bas = a;
    if (sens === 0) { if (haut - ref >= seuil && a === haut) sens = 1; else if (ref - bas >= seuil && a === bas) sens = -1; }
    else if (sens === 1 && haut - a >= seuil) { p += haut - ref; ref = haut; bas = a; sens = -1; }
    else if (sens === -1 && a - bas >= seuil) { m += ref - bas; ref = bas; haut = a; sens = 1; }
  }
  if (sens === 1) p += haut - ref; if (sens === -1) m += ref - bas;
  const reste = alts.at(-1) - alts[0] - (p - m); if (reste > 0) p += reste; else m -= reste; // le bilan net reste exact
  return { plus: p, moins: m };
}
export function troncon(pts, cum, s1, s2) {
  const a = position(pts, cum, s1), b = position(pts, cum, s2), l = [a, ...pts.filter((_, i) => cum[i] > s1 && cum[i] < s2), b];
  return { de: a, a: b, distance: s2 - s1, cap: s2 - s1 > 1 && dist(a, b) > 20 ? cap(a, b) : null, deniv: denivele(l.map(p => p[2])) };
}
