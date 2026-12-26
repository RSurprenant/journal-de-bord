import * as S from './store.js';
import * as C from './calc.js';
import * as M from './symboles.js';
import { h, champ, section, vivant, viderVivants, actualiser, toast, maintenant, montrer, choisirHeure } from './ui.js';
import * as Sol from './soleil.js';
const { lire, enfants, ecrireChamp } = S, main = document.querySelector('main'), $ = s => document.querySelector(s);
const auj = () => C.iso(new Date()), stock = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// ---------- Sorties et jours
const joursDe = s => enfants(s.id, 'jour');
const sortieDe = j => S.recs.get(j.parent);
function dateJour(j) {
  if (lire(j, 'date')) return C.parseDate(lire(j, 'date'));
  const d = C.parseDate(lire(sortieDe(j), 'debut')); return d ? C.plusJours(d, +lire(j, 'ordre') || 0) : null;
}
const precedent = j => { const l = joursDe(sortieDe(j)); return l[l.indexOf(j) - 1]; };
const enTete = (j, k) => lire(j, k) || lire(sortieDe(j), k);
/** Valeur du même champ au jour précédent (cartes, déclinaison…). */
const repris = k => j => { for (let p = precedent(j); p; p = precedent(p)) if (lire(p, k)) return lire(p, k); return null; };
const segments = j => enfants(j.id, 'segment');
const calculs = j => C.itineraire(segments(j).map(s => s.f), { depart: lire(j, 'depart'), dinerDebut: lire(j, 'dinerDebut'), dinerFin: lire(j, 'dinerFin') });
/** Lieu d'arrivée : écrit, sinon le dernier point de l'itinéraire. */
const arrivee = (j, k) => lire(j, `arr_${k}`) || ({ nom: lire(segments(j).at(-1), 'nom'), coord: lire(segments(j).at(-1), 'coord') })[k] || '';
/** Lieu de départ : écrit, sinon l'arrivée de la veille. */
const depuisVeille = (j, k) => { const p = precedent(j); return p ? arrivee(p, k) || null : null; };
const departDe = (j, k) => lire(j, `dep_${k}`) || depuisVeille(j, k) || '';
const nomSortie = s => lire(s, 'nom') || lire(s, 'lieu') || 'Sortie sans nom';
const datesSortie = s => { const l = joursDe(s).map(dateJour).filter(Boolean); return l.length ? (l.length > 1 ? `${C.fmtDate(l[0], true)} au ${C.fmtDate(l.at(-1), true)} ${l.at(-1).slice(0, 4)}` : C.fmtDate(l[0])) : lire(s, 'debut'); };
function jourActuel() {
  const trouve = d => { for (const s of S.sorties()) for (const j of joursDe(s)) if (dateJour(j) === d) return j; };
  return trouve(auj()) || (new Date().getHours() < 6 ? trouve(C.plusJours(auj(), -1)) : null);
}
const enDirect = j => { const d = dateJour(j); return d === auj() || (new Date().getHours() < 6 && d === C.plusJours(auj(), -1)); };

/** Position pour le soleil : la plus précise trouvée dans la journée, sinon le secteur, sinon un lieu connu. */
function positionJour(j) {
  const s = sortieDe(j), segs = segments(j).map(x => lire(x, 'coord'));
  for (const c of [lire(j, 'arr_coord'), lire(j, 'dep_coord'), depuisVeille(j, 'coord'), lire(j, 'din_coord'), ...segs, lire(s, 'secteur')]) { const p = Sol.parseCoord(c); if (p) return { pos: p, nom: 'tes coordonnées' }; }
  for (const t of [lire(j, 'lieu'), lire(s, 'lieu'), departDe(j, 'nom'), arrivee(j, 'nom'), lire(s, 'nom')]) { const l = Sol.lieuConnu(t); if (l) return { pos: l.pos, nom: `${l.nom}, à quelques minutes près` }; }
  return null;
}
function soleilJour(j) {
  const d = dateJour(j), p = positionJour(j), r = d && p && Sol.soleil(d, p.pos); if (!r) return null;
  const f = x => C.fmtHeure(Math.floor((x.getHours() * 3600 + x.getMinutes() * 60 + x.getSeconds() + 30) / 60)); return { lever: f(r.lever), coucher: f(r.coucher), nom: p.nom };
}

// ---------- Actions
const aller = hash => { location.hash = hash; page(); };
function nouvelleSortie() { const s = S.creer('sortie', '', {}); brouillons.set(s.id, s); aller(`#/sortie/${s.id}`); }
const brouillons = new Map(), trouver = id => S.recs.get(id) || brouillons.get(id);
function ajouterJour(s) {
  const l = joursDe(s), j = S.creer('jour', s.id, { ordre: String(l.length ? +lire(l.at(-1), 'ordre') + 1 : 0) }); S.enregistrer(j); return j;
}
function creerJours(s) {
  const a = C.parseDate(lire(s, 'debut')), b = C.parseDate(lire(s, 'fin')), n = a && b ? C.ecartJours(a, b) + 1 : 1;
  if (n < 1 || n > 60) return toast(n < 1 ? 'La date de fin est avant la date de début.' : 'Plus de 60 jours : vérifie les dates.');
  if (!S.recs.has(s.id)) S.enregistrer(s);
  let j; for (let i = 0; i < n; i++) { const x = ajouterJour(s); j ??= x; }
  navigator.storage?.persist?.(); n === 1 ? aller(`#/jour/${j.id}`) : page();
}
function ajouterSegment(j, f = {}) { const l = segments(j), s = S.creer('segment', j.id, { ordre: String(l.length ? +lire(l.at(-1), 'ordre') + 1 : 1), ...f }); S.enregistrer(s); return s; }
function effacer(r, quoi, apres) { S.supprimer(r); toast(`${quoi} : supprimé`, () => { S.restaurer(r); page(); }); apres ? aller(apres) : page(); }
function deplacer(j, s, d) { const l = segments(j), i = l.indexOf(s), o = l[i + d]; if (!o) return; l.splice(i, 1); l.splice(i + d, 0, s); l.forEach((x, n) => ecrireChamp(x, 'ordre', String(n + 1))); page(); }
const prochain = j => segments(j).find(s => !lire(s, 'arrivee'));
function pointAtteint(j) {
  const t = maintenant(), changer = (r, k, quoi) => ['Changer', () => choisirHeure(`${quoi} : corriger l’heure`, t, x => { ecrireChamp(r, k, x); toast(`${quoi} à ${x}`); })];
  if (!lire(j, 'depart')) { ecrireChamp(j, 'depart', t); return toast(`Départ à ${t}`, () => ecrireChamp(j, 'depart', ''), changer(j, 'depart', 'Départ')); }
  const s = prochain(j);
  if (s) { ecrireChamp(s, 'arrivee', t); return toast(`Arrivé à ${lire(s, 'nom') || 'ce point'} à ${t}`, () => ecrireChamp(s, 'arrivee', ''), changer(s, 'arrivee', 'Arrivé')); }
  const nv = ajouterSegment(j, { arrivee: t }); page(); toast(`Nouveau point ajouté à ${t}`, () => { S.supprimer(nv); page(); }, changer(nv, 'arrivee', 'Arrivé'));
}
function nouveau(type, j) {
  const direct = enDirect(j), nuit = new Date().getHours() < 6, p = precedent(j);
  let cible = j;
  if (type === 'meteo' && direct && nuit && dateJour(j) === auj() && p && dateJour(p) === C.plusJours(auj(), -1)) cible = p;
  const r = S.creer(type, cible.id, direct ? { heure: maintenant(), date: auj() } : {});
  brouillons.set(r.id, r); if (cible !== j) toast('Relevé rangé dans la nuit du jour précédent.'); aller(`#/${type}/${r.id}`);
}
/** Vraie date d'un relevé ou d'une note : écrite, sinon déduite (0 h à 6 h = lendemain pour la météo). */
function dateDe(r, j) {
  if (lire(r, 'date')) return C.parseDate(lire(r, 'date'));
  const d = dateJour(j), m = C.parseHeure(lire(r, 'heure')); return d && r.type === 'meteo' && m !== null && m < 360 ? C.plusJours(d, 1) : d;
}
function sauvegarder() {
  const d = new Date(), z = n => String(n).padStart(2, '0'), nom = `journal-de-bord_${C.iso(d)}_${z(d.getHours())}${z(d.getMinutes())}.json`;
  const u = URL.createObjectURL(new Blob([S.exporter()], { type: 'application/json' })); h('a', { href: u, download: nom }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  stock.set('sauvegarde', String(Date.now())); actualiser(); toast(`Envoyé dans Téléchargements : ${nom}`);
}
const quand = ms => { const d = new Date(+ms), t = C.fmtHeure(d.getHours() * 60 + d.getMinutes()); return C.iso(d) === auj() ? `aujourd’hui à ${t}` : `${C.fmtDate(C.iso(d))} à ${t}`; };
const blocSauvegarde = () => h('div', { class: 'rang' }, h('button', { class: 'btn', onclick: sauvegarder }, 'Sauvegarder'),
  vivant(() => h('span', { class: 'doux' }, stock.get('sauvegarde') ? `Dernière sauvegarde : ${quand(stock.get('sauvegarde'))}` : 'Aucune sauvegarde faite sur cet appareil')));

// ---------- Pages
function accueil() {
  const l = S.sorties().sort((a, b) => (dateJour(joursDe(b)[0] || {f:{}, parent: b.id}) || '').localeCompare(dateJour(joursDe(a)[0] || {f:{}, parent: a.id}) || '')), j = jourActuel();
  return [h('div', { class: 'rang' }, h('h1', {}, 'Sorties'), h('button', { class: 'btn fort', style: 'margin-left:auto', onclick: nouvelleSortie }, 'Nouvelle sortie')),
    j && h('a', { class: 'btn', href: `#/jour/${j.id}` }, `Ouvrir la journée en cours : ${nomSortie(sortieDe(j))}`),
    l.length ? h('ul', { class: 'liste' }, l.map(s => h('li', {}, h('a', { class: 'ligne', href: `#/sortie/${s.id}` }, h('h3', {}, nomSortie(s)), h('p', { class: 'doux' }, [datesSortie(s), lire(s, 'activite')].filter(Boolean).join(', '))))))
      : h('p', {}, 'Aucune sortie pour l’instant. Crée la première, ou importe une sauvegarde dans les réglages.'),
    installer && h('button', { class: 'btn', onclick: async () => { const e = installer; installer = null; await e.prompt(); page(); } }, 'Installer sur cet appareil'), blocSauvegarde()];
}
function pageSortie(s) {
  const l = joursDe(s);
  return [h('h1', {}, vivant(() => S.recs.has(s.id) || !S.vide(s) ? nomSortie(s) : 'Nouvelle sortie')),
    h('div', { class: 'grille' }, champ(s, 'nom', 'Nom de la sortie', { ex: 'Traversée des monts Groulx' }), champ(s, 'lieu', 'Lieu', { ex: 'Monts Groulx' }),
      champ(s, 'activite', 'Activité', { ex: 'Randonnée' }), champ(s, 'responsable', 'Responsable de sortie'),
      champ(s, 'secteur', 'Coordonnées du secteur', { position: true, ex: '19U 554 800 E, 5 702 200 N', aide: 'Facultatif. Sert à calculer le lever et le coucher du soleil.' }),
      champ(s, 'debut', 'Début', { date: true, ex: 'JJ MM AAAA' }), champ(s, 'fin', 'Fin', { date: true, ex: 'JJ MM AAAA' }),
      champ(s, 'groupe', 'Groupe', { long: true, classe: 'large', aide: 'Initiales ou prénoms seulement, notes de santé courtes. Garde les fiches médicales ailleurs.' })),
    l.length ? [h('h2', {}, 'Jours'), h('ul', { class: 'liste' }, l.map((j, i) => h('li', {}, h('a', { class: 'ligne', href: `#/jour/${j.id}` }, h('h3', {}, `Jour ${i + 1}`),
      vivant(() => h('p', { class: 'doux' }, [dateJour(j) ? C.fmtDate(dateJour(j)) : lire(j, 'date') || 'Date à préciser', [departDe(j, 'nom'), arrivee(j, 'nom')].filter(Boolean).join(' vers ')].filter(Boolean).join(', '))))))),
    h('div', { class: 'rang' }, h('button', { class: 'btn', onclick: () => { ajouterJour(s); page(); } }, 'Ajouter un jour'),
      l.length > 1 && h('button', { class: 'btn lien', onclick: () => effacer(l.at(-1), `Jour ${l.length}`) }, `Supprimer le jour ${l.length}`)), h('div', {}, h('button', { class: 'btn', onclick: () => pdf(joursDe(s), nomSortie(s)) }, l.length > 1 ? `PDF de la sortie (${l.length} jours)` : 'PDF de la sortie')), blocSauvegarde()]
      : h('div', {}, h('button', { class: 'btn fort', onclick: () => creerJours(s) }, vivant(() => { const a = C.parseDate(lire(s, 'debut')), b = C.parseDate(lire(s, 'fin')), n = a && b ? C.ecartJours(a, b) + 1 : 1; return n > 1 && n <= 60 ? `Créer les ${n} jours` : 'Créer la journée'; }))),
    S.recs.has(s.id) && h('div', {}, h('button', { class: 'btn lien', onclick: () => { if (confirm(`Supprimer « ${nomSortie(s)} » et ses ${l.length} jour(s) ? Elle restera dans la corbeille, dans les réglages.`)) effacer(s, nomSortie(s), '#/'); } }, 'Supprimer la sortie'))];
}
const AEQ = M.AEQ.map(([v]) => [v]);
const lieu = (j, p, extra = {}) => [champ(j, `${p}_nom`, 'Endroit', extra.nom), champ(j, `${p}_coord`, 'Coordonnées', { ex: '19U 554 800 E, 5 702 200 N', position: true, ...extra.coord }),
  champ(j, `${p}_alt`, 'Altitude (m)', extra.alt), champ(j, `${p}_eau`, 'Source d’eau', extra.eau), champ(j, `${p}_site`, 'Détails du site', { long: true, ex: 'Refuge, toilette, foyer, places de tente, exposition', ...extra.site }),
  h('div', {}, champ(j, `${p}_zone`, 'Zone AEQ', { puces: AEQ, ...extra.zone }), h('details', { class: 'choix' }, h('summary', {}, 'Critères des zones'), h('p', { class: 'doux' }, 'Prends le niveau le plus élevé parmi les critères.'), h('table', {}, M.AEQ.map(([z, t]) => h('tr', {}, h('th', {}, z), h('td', {}, t))))))];

/** Valeurs calculées ou reprises de la journée : les mêmes pour l'écran et le PDF. */
function autos(j) {
  const s = sortieDe(j), tot = () => calculs(j), reelle = () => C.parseDist(lire(j, 'distance'), 'km') ?? (lire(j, 'distance') ? null : tot().distance.t);
  const v = (a, b) => { const x = C.parseHeure(a), y = C.parseHeure(b); return x !== null && y !== null ? (y - x + 1440) % 1440 : null; };
  const f = {
    date: () => { const d = C.parseDate(lire(s, 'debut')); return d ? C.plusJours(d, +lire(j, 'ordre') || 0).split('-').reverse().join('/') : null; },
    distance: () => { const d = tot().distance; return d.n && !d.flou && tot().segs.some(x => x.arr !== null) ? C.fmtKm(d.t) : null; },
    vitesse: () => { const c = tot(), d = reelle(); const x = c.reel.flou || (!lire(j, 'distance') && (c.distance.flou || c.reel.n < segments(j).length)) ? null : C.vitesse(d, c.reel.t); return x ? C.fmtNum(x, 2) : null; },
    vitesseGlobale: () => { const c = tot(), fin = lire(j, 'arrivee') || lire(segments(j).at(-1), 'arrivee'); const x = !lire(j, 'distance') && (c.distance.flou || c.reel.n < segments(j).length) ? null : C.vitesse(reelle(), v(lire(j, 'depart'), fin)); return x ? C.fmtNum(x, 2) : null; },
    arriveeEstimee: () => arriveeEstimee(j),
    arrivee: () => (prochain(j) ? null : lire(segments(j).at(-1), 'arrivee') || null),
    soleilLever: () => soleilJour(j)?.lever, soleilCoucher: () => soleilJour(j)?.coucher, arr_nom: () => arrivee(j, 'nom'), arr_coord: () => arrivee(j, 'coord'),
  };
  for (const k of ['lieu', 'activite', 'responsable']) f[k] = () => lire(s, k);
  for (const k of ['cartes', 'declinaison', 'geodesie', 'guides']) f[k] = () => repris(k)(j);
  for (const k of ['nom', 'coord', 'alt', 'eau', 'site', 'zone']) f[`dep_${k}`] = () => depuisVeille(j, k);
  return f;
}
const joindre = (a, b) => [a, b].filter(Boolean).join(' '), pressionTxt = p => { const n = parseFloat(p.replace(',', '.')); return n > 500 ? unite(p, 'hPa') : n > 50 ? unite(p, 'kPa') : p; };
const SENSIBLES = /^(Santé|Médicament|Accident) : /;
/** Tout ce que le PDF imprime pour une journée. */
function donneesPdf(j, sansSante) {
  const s = sortieDe(j), l = joursDe(s), i = l.indexOf(j), au = autos(j), dj = dateJour(j), c = calculs(j), segs = segments(j), x = {};
  for (const k of new Set([...Object.keys(j.f), ...Object.keys(au)])) { const e = lire(j, k), a = e ? '' : au[k]?.() || ''; x[k] = { t: e || a, a: !e }; }
  if (dj) x.date.t = C.fmtDate(dj);
  const somme = (o, f) => (o.n ? { t: f(o.t), a: true } : ''), pm = (a, b) => [a && `+${a.replace(/^\+\s*/, '')}`, b && `-${b.replace(/^[-−–]\s*/, '')}`].filter(Boolean).join('\n');
  const flou = c.distance.flou + c.dplus.flou + c.dmoins.flou + c.estime.flou + c.reel.flou;
  const releves = enfants(j.id, 'meteo').map(r => { const d = dateDe(r, j), h0 = lire(r, 'heure'); return { r, d, m: C.parseHeure(h0), p: C.periode(h0, d, dj), quand: [h0, d && d !== dj ? C.fmtDate(d, true) : ''].filter(Boolean).join(', ') }; }).sort((a, b) => (a.d || '').localeCompare(b.d || '') || (a.m ?? 1e4) - (b.m ?? 1e4));
  const choisis = ['Matin', 'Après-midi', 'Soir', 'Nuit'].map(p => releves.find(o => o.p === p));
  const cle = r => { const m = C.parseHeure(lire(r, 'heure')), d = dateDe(r, j); return m === null ? 1e6 : m + (dj && d > dj ? 1440 : 0); };
  const notes = enfants(j.id, 'note').sort((a, b) => cle(a) - cle(b)), gardees = notes.filter(n => !sansSante || !SENSIBLES.test(lire(n, 'texte'))), otees = notes.length - gardees.length;
  return {
    titre: nomSortie(s), sous: `Jour ${i + 1} de ${l.length}${dj ? `, ${C.fmtDate(dj)}` : ''}`, numero: `${i + 1} de ${l.length}`, v: new Proxy(x, { get: (o, k) => o[k] || '' }), unites: (t, u) => (t ? unite(t, u) : ''),
    segments: segs.map((g, n) => ({ nom: lire(g, 'nom'), coord: lire(g, 'coord'), azimut: lire(g, 'azimut'), distance: unite(lire(g, 'distance'), 'm'), deniv: pm(unite(lire(g, 'dplus'), 'm'), unite(lire(g, 'dmoins'), 'm')), terrain: lire(g, 'terrain'), estime: lire(g, 'estime'), reel: lire(g, 'reel') || (c.segs[n].calc !== null ? { t: C.fmtDuree(c.segs[n].calc), a: true } : '') })),
    totaux: { distance: somme(c.distance, C.fmtKm), estime: somme(c.estime, C.fmtDuree), reel: somme(c.reel, C.fmtDuree), note: flou ? `${flou} valeur${flou > 1 ? 's' : ''} non comptée${flou > 1 ? 's' : ''}, nombre pas clair` : '',
      deniv: c.dplus.n || c.dmoins.n ? { t: [c.dplus.n && `+${C.fmtNum(c.dplus.t)} m`, c.dmoins.n && `-${C.fmtNum(c.dmoins.t)} m`].filter(Boolean).join('\n'), a: true } : '' },
    meteo: choisis.map(o => o && { ...Object.fromEntries(['temp', 'tempTend', 'ciel', 'nuages', 'precip', 'vent', 'ventDir', 'pressionTend', 'texte'].map(k => [k, lire(o.r, k)])), heureTxt: o.quand, pressionTxt: pressionTxt(lire(o.r, 'pression')) }),
    autresReleves: releves.filter(o => !choisis.includes(o)).map(o => ({ quand: o.quand || 'Sans heure', t: texteMeteo(o.r) })),
    notes: [...gardees.map(n => ({ quand: [lire(n, 'heure'), dateDe(n, j) !== dj && dateDe(n, j) ? C.fmtDate(dateDe(n, j), true) : ''].filter(Boolean).join(', '), t: lire(n, 'texte') })), ...(otees ? [{ quand: '', t: `${otees} note${otees > 1 ? 's' : ''} de santé ou d’accident retirée${otees > 1 ? 's' : ''} de ce PDF.` }] : [])],
  };
}
async function fairePdf(js, nom, sansSante) {
  toast('Création du PDF…');
  try {
    const { creerPdf } = await import('./pdf.js'), o = await creerPdf(js.map(j => donneesPdf(j, sansSante)), nom), u = URL.createObjectURL(new Blob([o], { type: 'application/pdf' }));
    const fic = `${nom.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim()}.pdf`; h('a', { href: u, download: fic }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000); toast(`Envoyé dans Téléchargements : ${fic}`);
  } catch (e) { console.error(e); toast(`Le PDF n’a pas pu être créé (${e.message}). Tes données sont intactes.`); }
}
/** Demande quoi faire des notes de santé seulement s'il y en a. */
function pdf(js, nom) {
  if (!js.some(j => enfants(j.id, 'note').some(n => SENSIBLES.test(lire(n, 'texte'))))) return fairePdf(js, nom, false);
  const fin = x => () => { d.close(); fairePdf(js, x ? `${nom} sans notes de santé` : nom, x); };
  const d = h('dialog', { class: 'heure', 'aria-label': 'Notes de santé' }, h('h2', {}, 'Ce journal contient des notes de santé ou d’accident'), h('p', {}, 'Les notes marquées Santé, Médicament ou Accident peuvent être retirées si tu partages le PDF. Relis quand même les autres textes.'),
    h('button', { class: 'btn fort', onclick: fin(true) }, 'Créer sans ces notes'), h('button', { class: 'btn', onclick: fin(false) }, 'Créer avec toutes les notes'), h('button', { class: 'btn lien', onclick: () => d.close() }, 'Annuler'));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
}

function pageJour(j) {
  const s = sortieDe(j), l = joursDe(s), i = l.indexOf(j), direct = enDirect(j), heure = { heure: () => direct }, H = new Date().getHours();
  const futur = (dateJour(j) || '') > auj(), du = k => ({ calc: () => lire(s, k), source: 'Repris de la sortie' }), hier = k => ({ calc: () => repris(k)(j), source: 'Repris du jour précédent' });
  const veille = k => ({ calc: () => depuisVeille(j, k), source: 'Repris de l’arrivée de la veille' }), dernier = k => ({ calc: () => (lire(segments(j).at(-1), k) || null), source: 'Repris du dernier point' });
  const tot = () => calculs(j), au = autos(j);
  const soleilChamp = (k, t) => champ(j, `soleil${t}`, `${t} du soleil`, { heure: () => false, calc: () => soleilJour(j)?.[k] || null, source: () => `Calculé pour ${soleilJour(j)?.nom}` });
  return [
    h('div', { class: 'haut' }, h('div', { class: 'rang' }, h('h1', {}, `Jour ${i + 1} de ${l.length}`), h('span', { style: 'margin-left:auto', class: 'rang' },
      l[i - 1] && h('a', { class: 'btn petit', href: `#/jour/${l[i - 1].id}` }, 'Jour précédent'), l[i + 1] && h('a', { class: 'btn petit', href: `#/jour/${l[i + 1].id}` }, 'Jour suivant'))),
      vivant(() => h('p', { class: 'doux' }, [dateJour(j) ? C.fmtDate(dateJour(j)) : lire(j, 'date') || 'Date à préciser', enTete(j, 'lieu'), enTete(j, 'activite')].filter(Boolean).join(', '))),
      vivant(() => { const x = soleilJour(j), a = lire(j, 'soleilLever') || x?.lever, b = lire(j, 'soleilCoucher') || x?.coucher; return (a || b) && h('p', { class: 'doux' }, [a && `Lever du soleil ${a}`, b && `coucher ${b}`].filter(Boolean).join(', ')); })),
    h('div', { class: 'gauche' }, vivant(() => panneau(j, direct)), h('h2', {}, 'Déroulement'), vivant(() => fil(j)), h('button', { class: 'btn', style: 'justify-self:start', onclick: () => pdf([j], `${nomSortie(s)} jour ${i + 1}${dateJour(j) ? ` ${dateJour(j)}` : ''}`) }, 'PDF de la journée'), blocSauvegarde()),
    h('div', { class: 'droite' },
      section(`${j.id}-plan`, 'Plan de la journée', futur, h('div', { class: 'grille' },
        champ(j, 'date', 'Date', { date: true, calc: () => au.date(), source: 'Selon le début de la sortie' }),
        champ(j, 'lieu', 'Lieu', du('lieu')), champ(j, 'activite', 'Activité', du('activite')), champ(j, 'responsable', 'Responsable de sortie', du('responsable')),
        champ(j, 'cartes', 'Références des cartes', { ex: '1:50 000, 22N/08', ...hier('cartes') }), champ(j, 'declinaison', 'Déclinaison magnétique', { ex: '19° Ouest', ...hier('declinaison') }),
        champ(j, 'geodesie', 'Système géodésique', { ex: 'NAD83 / WGS84', ...hier('geodesie') }), champ(j, 'guides', 'Guides de référence', hier('guides')), champ(j, 'azimutSecours', 'Azimut de secours', { ex: '270°, vers la route 389' }),
        champ(j, 'planif', 'Risques et obstacles anticipés', { long: true, classe: 'large' }))),
      section(`${j.id}-iti`, 'Itinéraire', futur || !segments(j).length, h('div', { class: 'grille' }, champ(j, 'dep_nom', 'Point de départ', veille('nom')), champ(j, 'dep_coord', 'Coordonnées', { position: true, ...veille('coord') }), champ(j, 'dep_alt', 'Altitude de départ (m)', veille('alt')), champ(j, 'dep_terrain', 'Terrain et risques au départ')),
        segments(j).map((x, n, t) => segment(j, x, n, t.length, heure)),
        h('div', {}, h('button', { class: 'btn', onclick: () => { const x = ajouterSegment(j); page(); const e = document.getElementById(x.id); e.scrollIntoView({ block: 'center' }); e.querySelector('input').focus(); } }, 'Ajouter un segment')),
        vivant(() => { const c = tot(), f = (t, o, g) => (o.n || o.flou) ? h('span', {}, h('span', {}, `${t} `), g(o.t), o.flou ? ` (${o.flou} valeur${o.flou > 1 ? 's' : ''} non comptée${o.flou > 1 ? 's' : ''}, nombre pas clair)` : '') : null;
          const x = [f('Distance', c.distance, C.fmtKm), f('Montée', c.dplus, n => `+${C.fmtNum(n)} m`), f('Descente', c.dmoins, n => `-${C.fmtNum(n)} m`), f('Temps estimé', c.estime, C.fmtDuree), f('Temps réel', c.reel, C.fmtDuree)].filter(Boolean); return x.length ? h('div', { class: 'totaux' }, x) : null; }),
        h('div', { class: 'grille' }, champ(j, 'distance', 'Distance parcourue (km)', { calc: () => au.distance(), source: 'Somme des segments' }),
          champ(j, 'vitesse', 'Vitesse moyenne de déplacement (km/h)', { calc: () => au.vitesse()}),
          champ(j, 'vitesseGlobale', 'Vitesse globale, arrêts compris (km/h)', { calc: () => au.vitesseGlobale()}))),
      section(`${j.id}-matin`, 'Matin et départ', direct && H < 11, h('div', { class: 'grille' }, champ(j, 'lever', 'Heure du lever', heure), champ(j, 'depart', 'Heure du départ', heure), lieu(j, 'dep', { nom: veille('nom'), coord: veille('coord'), alt: veille('alt'), eau: veille('eau'), site: veille('site'), zone: veille('zone') }))),
      section(`${j.id}-prev`, 'Prévisions et soleil', false, h('div', { class: 'grille' }, champ(j, 'bulletin', 'Bulletin météo', { long: true, ex: 'AM, PM, soir, nuit' }), champ(j, 'interpretation', 'Mon interprétation sur le terrain', { long: true }), soleilChamp('lever', 'Lever'), soleilChamp('coucher', 'Coucher'), vivant(() => !soleilJour(j) && h('p', { class: 'doux large' }, !dateJour(j) ? 'Le soleil se calcule dès que la date de la journée est claire.' : 'Pour calculer le soleil, écris des coordonnées complètes (avec la zone, comme 19U) ou utilise ta position dans la page de la sortie.')))),
      section(`${j.id}-diner`, 'Dîner', direct && H >= 11 && H < 14, h('div', { class: 'grille' }, champ(j, 'dinerDebut', 'Début', heure), champ(j, 'dinerFin', 'Fin', heure), lieu(j, 'din'))),
      section(`${j.id}-rando`, 'Randonnée', false, h('div', { class: 'grille' }, champ(j, 'sentiers', 'Nom et numéro des sentiers'), champ(j, 'pente', 'Degré de pente'), champ(j, 'etatSentier', 'État du sentier', { long: true, ex: 'Sec, boueux, enneigé, glacé, arbres tombés' }), champ(j, 'autres', 'Autres données', { long: true }))),
      section(`${j.id}-camp`, 'Camp et arrivée', direct && H >= 14, h('div', { class: 'grille' }, champ(j, 'arriveeEstimee', 'Arrivée estimée', { calc: () => au.arriveeEstimee()}), champ(j, 'arrivee', 'Heure d’arrivée', { ...heure, calc: () => au.arrivee(), source: 'Heure du dernier point' }), lieu(j, 'arr', { nom: dernier('nom'), coord: dernier('coord') }))),
      section(`${j.id}-bilan`, 'Bilan de la journée', false, champ(j, 'retro', 'Risques et obstacles rencontrés, observations', { long: true }), champ(j, 'commentaires', 'Autres informations et commentaires', { long: true, ex: 'Rapport d’accident n°, équipement à réparer, suivi d’une demande' })))];
}
/** Départ + temps estimés + dîner noté (sans le dîner s'il n'est pas noté). */
function arriveeEstimee(j) {
  const c = calculs(j), d = C.parseHeure(lire(j, 'depart')), a = C.parseHeure(lire(j, 'dinerDebut')), b = C.parseHeure(lire(j, 'dinerFin')), n = segments(j).length;
  if (d === null || !n || c.estime.n < n) return null; return C.fmtHeure(d + c.estime.t + (a !== null && b !== null && b > a ? b - a : 0));
}
function segment(j, s, n, total, heure) {
  return h('div', { class: 'seg', id: s.id }, h('div', { class: 'rang' }, h('h3', {}, `Segment ${n + 1}`), h('span', { class: 'rang', style: 'margin-left:auto' },
    n > 0 && h('button', { class: 'btn petit', onclick: () => deplacer(j, s, -1) }, 'Monter'), n < total - 1 && h('button', { class: 'btn petit', onclick: () => deplacer(j, s, 1) }, 'Descendre'),
    h('button', { class: 'btn petit lien', onclick: () => effacer(s, `Segment ${n + 1}`) }, 'Supprimer'))),
  h('div', { class: 'grille' }, champ(s, 'nom', 'Jusqu’à', { classe: 'large', ex: 'Lac, intersection, sommet' }), champ(s, 'coord', 'Coordonnées UTM', { ex: '574 032', position: true }), champ(s, 'azimut', 'Azimut magnétique'), champ(s, 'distance', 'Distance (m)', { ex: '4500 ou 4,5 km' }),
    champ(s, 'dplus', 'Dénivelé + (m)'), champ(s, 'dmoins', 'Dénivelé - (m)'), champ(s, 'estime', 'Temps estimé', { ex: '2 h 15' }), champ(s, 'terrain', 'Terrain et sources de risque', { classe: 'large', ex: 'Sentier en forêt, boueux, montée modérée' }),
    champ(s, 'arrivee', 'Arrivé à', heure), champ(s, 'reparti', 'Reparti à', heure), champ(s, 'reel', 'Temps réel', { calc: () => { const x = calculs(j).segs[segments(j).indexOf(s)]; return x?.calc != null ? C.fmtDuree(x.calc) : null; }, source: 'Calculé sans le dîner' })));
}
function panneau(j, direct) {
  const l = segments(j), s = prochain(j), i = l.indexOf(s), fait = s ? l[i - 1] : l.at(-1);
  if (!s) return h('div', { class: 'prochain' }, h('h2', {}, l.length ? 'Itinéraire terminé' : 'Aucun point prévu'), h('p', {}, l.length ? `Dernier point : ${lire(l.at(-1), 'nom') || 'sans nom'}` : direct ? 'Ajoute un segment dans Itinéraire, ou note tes points en chemin avec le bouton du bas.' : 'Ajoute un segment dans Itinéraire.'));
  const c = calculs(j).segs[i], u = (k, un) => (/^\d+$/.test(lire(s, k).trim()) ? `${lire(s, k).trim()} ${un}` : lire(s, k));
  const d = (t, v) => v && h('div', {}, h('dt', {}, t), h('dd', {}, v));
  return h('div', { class: 'prochain' }, h('p', {}, `Prochain point, ${i + 1} de ${l.length}`), h('h2', {}, lire(s, 'nom') || 'Point sans nom'),
    h('dl', {}, d('Azimut', lire(s, 'azimut')), d('Distance', u('distance', 'm')), d('Montée', u('dplus', 'm')), d('Descente', u('dmoins', 'm')), d('Estimé', lire(s, 'estime')), d('Arrivée vers', c.eta !== null && C.fmtHeure(c.eta))),
    lire(s, 'terrain') && h('p', {}, lire(s, 'terrain')),
    direct && fait && lire(fait, 'arrivee') && !lire(fait, 'reparti') && h('button', { class: 'btn', onclick: () => { const t = maintenant(); ecrireChamp(fait, 'reparti', t); toast(`Reparti à ${t}`, () => ecrireChamp(fait, 'reparti', '')); } }, `Repartir de ${lire(fait, 'nom') || 'ce point'}`));
}
const unite = (v, u) => (/^[+\-−]?\d+([.,]\d+)?$/.test(v.trim()) ? `${v.trim()} ${u}` : v);
function texteMeteo(r) {
  const p = lire(r, 'pression');
  return [joindre(lire(r, 'temp') && unite(lire(r, 'temp'), '°C'), lire(r, 'tempTend')), lire(r, 'ciel'), lire(r, 'nuages'), lire(r, 'precip'), joindre(lire(r, 'vent') && `vent ${unite(lire(r, 'vent'), 'km/h')}`, lire(r, 'ventDir')), joindre(pressionTxt(p), lire(r, 'pressionTend')), lire(r, 'texte')].filter(Boolean).join(', ') || 'Relevé vide';
}
const resumeMeteo = r => [M.trouver([lire(r, 'ciel'), lire(r, 'nuages'), lire(r, 'precip')].join(' ; ')).map(M.svg), ' ', texteMeteo(r)];
function fil(j) {
  const it = [], dj = dateJour(j), cle = (t, d) => { const m = C.parseHeure(t); return m === null ? 1e6 : m + (dj && d && d > dj ? 1440 : 0); };
  const ev = (t, titre, sous, vers, cl) => t && it.push({ k: cle(t), t, titre, sous, vers, cl });
  ev(lire(j, 'lever'), 'Lever', '', `${j.id}-matin`); ev(lire(j, 'depart'), 'Départ', departDe(j, 'nom'), `${j.id}-matin`, 'point');
  const c = calculs(j);
  segments(j).forEach((s, i) => ev(lire(s, 'arrivee'), lire(s, 'nom') || `Point ${i + 1}`, [(lire(s, 'reel') || (c.segs[i].calc !== null && C.fmtDuree(c.segs[i].calc))) && `Temps réel ${lire(s, 'reel') || C.fmtDuree(c.segs[i].calc)}`, lire(s, 'estime') && `estimé ${lire(s, 'estime')}`, lire(s, 'reparti') && `reparti à ${lire(s, 'reparti')}`].filter(Boolean).join(', '), s.id, 'point'));
  ev(lire(j, 'dinerDebut'), 'Dîner', [lire(j, 'din_nom'), lire(j, 'dinerFin') && `jusqu’à ${lire(j, 'dinerFin')}`].filter(Boolean).join(', '), `${j.id}-diner`); ev(lire(j, 'arrivee'), 'Arrivée', arrivee(j, 'nom'), `${j.id}-camp`, 'point');
  for (const r of enfants(j.id, 'meteo')) { const d = dateDe(r, j), m = C.parseHeure(lire(r, 'heure')); it.push({ k: cle(lire(r, 'heure'), d), t: lire(r, 'heure'), titre: resumeMeteo(r), sous: `Météo, ${C.periode(lire(r, 'heure'), d, dj).toLowerCase()}${d && d !== dj ? `, ${C.fmtDate(d, true)}` : ''}`, href: `#/meteo/${r.id}` }); }
  for (const r of enfants(j.id, 'note')) it.push({ k: cle(lire(r, 'heure'), dateDe(r, j)), t: lire(r, 'heure'), titre: lire(r, 'texte') || 'Note vide', href: `#/note/${r.id}` });
  if (!it.length) return h('p', { class: 'doux' }, 'Rien de noté encore. Les notes, relevés et points atteints s’affichent ici, dans l’ordre.');
  return h('ol', { class: 'fil' }, it.sort((a, b) => a.k - b.k).map(x => h('li', { class: x.cl }, h('time', {}, C.parseHeure(x.t) !== null ? C.fmtHeure(C.parseHeure(x.t)) : ''), h('a', { class: 'corps', href: x.href || location.hash, onclick: x.href ? null : e => { e.preventDefault(); montrer(x.vers); } }, x.titre, (x.sous || (x.t && C.parseHeure(x.t) === null)) && h('small', {}, [C.parseHeure(x.t) === null && x.t, x.sous].filter(Boolean).join(', '))))));
}
const finFiche = (r, quoi) => h('div', { class: 'rang' }, h('a', { class: 'btn fort', href: `#/jour/${r.parent}` }, 'Terminé'), h('button', { class: 'btn lien', onclick: () => (S.recs.has(r.id) ? effacer(r, quoi, `#/jour/${r.parent}`) : aller(`#/jour/${r.parent}`)) }, 'Supprimer'));
function pageMeteo(r) {
  const j = S.recs.get(r.parent), t = M.TENDANCES, sym = { symboles: M.trouver }, direct = { heure: () => enDirect(j) };
  return [h('h1', {}, 'Relevé météo'), h('p', { class: 'doux' }, vivant(() => { const d = dateDe(r, j); return `${C.periode(lire(r, 'heure'), d, dateJour(j))}${d ? `, ${C.fmtDate(d)}` : ''}`; }), h('br'), 'Écris ce que tu veux. Les boutons sont des raccourcis.'),
    h('div', { class: 'grille' }, champ(r, 'heure', 'Heure', direct), champ(r, 'temp', 'Température (°C)'), champ(r, 'tempTend', 'Tendance de la température', { puces: t }),
      champ(r, 'ciel', 'Nébulosité', { ...sym, classe: 'large', puces: M.CIEL }), champ(r, 'nuages', 'Nuages', { ...sym, classe: 'large', mode: 'ajout', puces: { 'Types de nuages': M.NUAGES.map(([a, b]) => [a, '', b]) } }),
      champ(r, 'precip', 'Précipitations et autres conditions', { ...sym, classe: 'large', mode: 'ajout', puces: { Neige: M.PRECIP.slice(6, 12).map(([a, b]) => [a, '', b]), Pluie: M.PRECIP.slice(0, 6).map(([a, b]) => [a, '', b]), 'Bruine, verglas, averses, grêle': M.PRECIP.slice(12).map(([a, b]) => [a, '', b]), 'Brouillard, orage, poudrerie': M.AUTRES.map(([a, b]) => [a, '', b]) } }),
      champ(r, 'vent', 'Force du vent (km/h)', { puces: { 'Échelle de Beaufort': M.BEAUFORT.map(([b, k, d]) => [`Beaufort ${b} (${k} km/h)`, d]) } }), champ(r, 'ventDir', 'Le vent vient de', { puces: M.VENTS.map(x => [x]) }),
      champ(r, 'pression', 'Pression (hPa)', { aide: 'Ramenée au niveau de la mer, pour pouvoir comparer' }), champ(r, 'pressionTend', 'Tendance de la pression', { puces: t }),
      champ(r, 'texte', 'Remarque', { long: true, classe: 'large' }), champ(r, 'date', 'Date réelle du relevé', { date: true, calc: () => { const d = dateDe(r, j); return d ? d.split('-').reverse().join('/') : null; }, source: 'Selon la journée et l’heure' })), finFiche(r, 'Relevé')];
}
const SUJETS = ['Danger', 'Presqu’accident', 'Accident', 'Santé', 'Médicament', 'Équipement', 'Faune et flore', 'Suivi'];
function pageNote(r) {
  const j = S.recs.get(r.parent), c = champ(r, 'texte', 'Note', { long: true }), z = c.querySelector('textarea');
  return [h('h1', {}, 'Note'), c, h('div', { class: 'puces', role: 'group', 'aria-label': 'Sujet, facultatif' }, SUJETS.map(s => h('button', { class: 'puce', type: 'button', onclick: () => {
    const re = new RegExp(`^(?:${SUJETS.join('|')}) : `), t = lire(r, 'texte'), deja = t.startsWith(`${s} : `); ecrireChamp(r, 'texte', (deja ? '' : `${s} : `) + t.replace(re, '')); z.value = lire(r, 'texte'); z.focus(); } }, s))),
  h('p', { class: 'doux' }, 'Pour les personnes : initiales ou prénoms seulement.'), h('div', { class: 'grille' }, champ(r, 'heure', 'Heure', { heure: () => enDirect(j) })), finFiche(r, 'Note')];
}
const NOMS = { nom: 'Nom', texte: 'Texte', planif: 'Risques anticipés', retro: 'Risques rencontrés', commentaires: 'Commentaires', groupe: 'Groupe', arrivee: 'Arrivée', depart: 'Départ', distance: 'Distance', terrain: 'Terrain', coord: 'Coordonnées', heure: 'Heure', temp: 'Température', reel: 'Temps réel', estime: 'Temps estimé' }, TYPES = { sortie: 'Sortie', jour: 'Journée', segment: 'Segment', meteo: 'Relevé météo', note: 'Note' };
function reglages() {
  const etat = h('div', {}, 'Vérification…'); verifier(etat);
  const fichier = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = fichier.files[0]; if (!f) return; try { const b = S.importer(await f.text()); page(); toast(`Import réussi : ${b.neuf} fiche(s) ajoutée(s), ${b.maj} champ(s) mis à jour, ${b.versions} autre(s) version(s) gardée(s).`); } catch (e) { toast(e.message); } fichier.value = ''; } });
  const supp = [...S.recs.values()].filter(S.estSupprime), hist = [...S.recs.values()].flatMap(r => r.h.map(x => ({ r, x }))).sort((a, b) => b.x.t - a.x.t);
  return [h('h1', {}, 'Sauvegarde et réglages'), h('h2', {}, 'Sauvegarde'), blocSauvegarde(),
    h('p', { class: 'doux' }, 'Le fichier contient toutes tes sorties. Fais-en un chaque soir. Il reste sur le téléphone, donc il ne protège pas contre la perte de l’appareil : copie-le ailleurs dès que tu as du réseau.'),
    h('div', {}, fichier, h('button', { class: 'btn', onclick: () => fichier.click() }, 'Importer une sauvegarde')), h('p', { class: 'doux' }, 'L’import s’ajoute à ce qui est déjà ici. Pour chaque champ, la saisie la plus récente gagne et l’autre reste dans les versions gardées.'),
    h('h2', {}, 'Cet appareil'), etat, h('h2', {}, 'Affichage'), h('div', { class: 'puces' }, [['', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([v, t]) => h('button', { class: 'puce', 'aria-pressed': String((stock.get('theme') || '') === v), onclick: () => { stock.set('theme', v); theme(); page(); } }, t))),
    supp.length > 0 && [h('h2', {}, 'Corbeille'), h('ul', { class: 'liste' }, supp.map(r => h('li', { class: 'rang', style: 'padding:10px 0' }, h('span', { style: 'flex:1;min-width:0' }, `${TYPES[r.type]} : ${lire(r, 'nom') || lire(r, 'texte').slice(0, 80) || lire(r, 'heure') || 'sans nom'}`), h('button', { class: 'btn petit', onclick: () => { S.restaurer(r); page(); toast('Restauré.'); } }, 'Restaurer'))))],
    hist.length > 0 && [h('h2', {}, 'Versions gardées'), h('ul', { class: 'liste' }, hist.slice(0, 100).map(({ r, x }) => h('li', { class: 'rang', style: 'padding:10px 0' }, h('span', { style: 'flex:1;min-width:0' }, `${TYPES[r.type]}, ${NOMS[x.k] || x.k} : ${x.v}`, h('small', { class: 'doux', style: 'display:block' }, `Actuel : ${lire(r, x.k) || 'vide'}`)), lire(r, x.k) !== x.v && h('button', { class: 'btn petit', onclick: () => { const av = lire(r, x.k); if (av) r.h.push({ k: x.k, v: av, t: r.t[x.k] || 0 }); ecrireChamp(r, x.k, x.v); page(); } }, 'Reprendre'))))]];
}
async function verifier(e) {
  let hors = false, protege = false; try { hors = !!(await caches.match(new URL('js/app.js', document.baseURI), { ignoreSearch: true })) && !!navigator.serviceWorker?.controller; } catch {} try { protege = await navigator.storage.persisted(); } catch {}
  e.replaceChildren(h('table', {}, h('tr', {}, h('th', {}, 'Prêt hors ligne'), h('td', {}, hors ? 'Oui' : 'Pas encore. Recharge la page une fois avec du réseau.')), h('tr', {}, h('th', {}, 'Stockage protégé'), h('td', {}, protege ? 'Oui, Android ne le videra pas pour faire de la place' : ['Non. Installe l’app sur l’écran d’accueil, puis ', h('button', { class: 'btn petit', onclick: async () => { const ok = await navigator.storage?.persist?.(); verifier(e); toast(ok ? 'Stockage protégé.' : 'Refusé par le navigateur pour l’instant.'); } }, 'demande la protection')]))));
}

// ---------- Navigation
let installer = null, derniere = '';
function page() {
  const [, p, id] = location.hash.split('/'), r = id && trouver(id), y = scrollY, meme = derniere === location.hash; derniere = location.hash;
  const pj = r && !S.estSupprime(r) && { sortie: pageSortie, jour: pageJour, meteo: pageMeteo, note: pageNote }[p], ok = pj && r.type === p && (p === 'sortie' || (S.recs.has(r.parent) && !S.estSupprime(S.recs.get(r.parent))));
  viderVivants(); main.className = ok && p === 'jour' ? 'jour' : '';
  main.replaceChildren(...[ok ? pj(r) : p === 'reglages' ? reglages() : accueil()].flat(9).filter(Boolean));
  const ret = $('#retour'); ret.hidden = !ok && p !== 'reglages'; ret.href = ok && p === 'jour' ? `#/sortie/${r.parent}` : ok && p !== 'sortie' ? `#/jour/${r.parent}` : '#/'; ret.textContent = ok && p === 'jour' ? 'Sortie' : ok && p !== 'sortie' ? 'Journée' : 'Sorties';
  const b = $('.barre'); b.hidden = !(ok && p === 'jour');
  if (!b.hidden) {
    const direct = enDirect(r); b.classList.toggle('deux', !direct);
    b.replaceChildren(h('button', { class: 'btn', onclick: () => nouveau('note', r) }, 'Note'), h('button', { class: 'btn', onclick: () => nouveau('meteo', r) }, 'Météo'), ...(direct ? [vivant(() => {
      const s = prochain(r), parti = lire(r, 'depart'); return h('button', { class: 'btn fort', onclick: () => pointAtteint(r) }, parti ? 'Arrivé au point' : 'Départ', h('small', {}, parti ? (s ? lire(s, 'nom') || 'Point sans nom' : 'Nouveau point') : departDe(r, 'nom'))); })] : []));
  }
  scrollTo(0, meme ? y : 0); if (ok && p === 'note' && !lire(r, 'texte')) main.querySelector('textarea').focus();
}
function theme() { const t = stock.get('theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'sombre' : 'clair'); document.documentElement.dataset.theme = t; $('meta[name=theme-color]').content = t === 'sombre' ? '#22543b' : '#1d4a33'; }
theme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);
addEventListener('hashchange', () => { if (location.hash !== derniere) page(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; if (!location.hash.split('/')[1]) page(); });
// Au retour dans l'app après minuit ou le matin, « aujourd'hui » a changé
let jourVu = auj(); document.addEventListener('visibilitychange', () => { if (!document.hidden && jourVu !== auj()) { jourVu = auj(); if (!document.activeElement?.matches('input,textarea')) page(); } });
S.surEtat((e, err) => { $('.etat').textContent = e === 'ok' ? 'Enregistré' : e === 'cours' ? 'Enregistrement' : 'Non enregistré'; const a = $('.alerte'); a.hidden = e !== 'erreur' && !(e === 'cours' && !a.hidden); if (e === 'erreur') a.textContent = `L’enregistrement échoue (${err?.name || 'erreur'}). Ne ferme pas l’app : elle réessaie. Libère de l’espace et note l’essentiel sur papier.`; });
S.surChangement(q => { if (q === 'ailleurs' && !document.activeElement?.matches('input,textarea')) page(); else actualiser(); });
S.ouvrir().then(() => { const j = jourActuel(); if (!location.hash && j) history.replaceState(null, '', `#/jour/${j.id}`); page(); })
  .catch(e => main.replaceChildren(h('p', { class: 'alerte' }, `Impossible d’ouvrir les données sur cet appareil (${e?.name || 'erreur'}). Vérifie que tu n’es pas en navigation privée, puis recharge.`)));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg => {
  const pret = w => { if (w && navigator.serviceWorker.controller) { const b = $('#maj'); b.hidden = false; b.onclick = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('activer'); }; } };
  pret(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') pret(w); }); });
}).catch(() => {});
