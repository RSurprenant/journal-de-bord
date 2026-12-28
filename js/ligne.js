// La ligne du jour : ce qui reste entre maintenant et la nuit, en minutes depuis minuit. Sans affichage, pour pouvoir la tester.

/** Heures prévues des points, à partir du départ : [{ t, ecrit }], t null dès qu'une estimation manque. */
export function planifier(depart, estimes) {
  let t = depart; return estimes.map(e => (t = t === null || e === null || e === undefined ? null : t + e));
}
/** Clarté à un moment donné : 'nuit', 'soir' (aube ou crépuscule) ou 'jour'. Sans soleil calculé, tout est 'jour'. */
export function clarte(t, { aube, lever, coucher, nuit } = {}) {
  if (lever == null || coucher == null) return 'jour';
  if (t >= lever && t < coucher) return 'jour';
  return t < lever ? (t >= (aube ?? lever) ? 'soir' : 'nuit') : t < (nuit ?? coucher) ? 'soir' : 'nuit';
}
/**
 * restants : [{ id, nom, est }] dans l'ordre ; eta : arrivée calculée au premier.
 * Renvoie { rangs, sansHeure, retard, passe }. Un point sans heure calculable n'est jamais placé sur la ligne :
 * sa position ferait croire qu'il arrive avant ou après le demi-tour.
 */
export function ligneDuJour({ maintenant: m, soleil = {}, demiTour = null, restants = [], eta = null, parti = true, rentre = false }) {
  const rangs = [{ type: 'maintenant', t: m, o: 0 }], sansHeure = []; let retard = null, base = null;
  if (!rentre) restants.forEach((p, i) => {
    const t = !parti ? null : i === 0 ? eta : base === null || p.est === null || p.est === undefined ? null : base + p.est;
    base = t === null ? null : Math.max(t, m);
    if (t === null) sansHeure.push(p); else if (t < m) retard = t; else rangs.push({ type: 'point', t, o: 1, premier: i === 0, ...p });
  });
  const dernier = Math.max(...rangs.map(r => r.t));
  if (demiTour !== null && !rentre && demiTour > m) rangs.push({ type: 'demi', t: demiTour, o: 2 });
  for (const k of ['aube', 'lever', 'coucher', 'nuit']) if (soleil[k] != null && soleil[k] > m) rangs.push({ type: k, t: soleil[k], o: 3 });
  const fin = Math.max(...rangs.map(r => r.t)), clair = soleil.coucher != null ? Math.min(soleil.coucher, fin) : fin, fixes = rangs.map(r => r.t);
  // Les heures ne servent de repères qu'après le dernier point prévu
  for (let t = Math.ceil((dernier + 1) / 60) * 60; t < clair; t += 60) if (fixes.every(x => Math.abs(x - t) >= 35)) rangs.push({ type: 'heure', t, o: 4 });
  rangs.sort((a, b) => a.t - b.t || a.o - b.o);
  rangs.forEach((r, i) => { r.duree = i + 1 < rangs.length ? rangs[i + 1].t - r.t : 0; r.clarte = clarte(r.t, soleil); r.trajet = r.t < dernier; });
  return { rangs, sansHeure, retard, passe: demiTour !== null && !rentre && demiTour <= m };
}
