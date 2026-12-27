import * as S from './store.js';
import * as C from './calc.js';
import * as M from './symboles.js';
import { h, champ, section, vivant, viderVivants, actualiser, toast, maintenant, montrer, choisirHeure, repli, plier } from './ui.js';
import * as Sol from './soleil.js';
import { declinaison } from './magnetisme.js';
import * as Sync from './sync.js';
import * as Trace from './trace.js';
import * as Eau from './eau.js';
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
const estNeige = j => /\bski|splitboard|snowboard|planche (à|a) neige|raquette/i.test(enTete(j, 'activite')) || ajoutee(j, 'neige');
// Mer, rivière ou lac selon l'activité écrite, une fiche déjà notée, ou une section ajoutée à la main
const sectionsDe = j => lire(j, '_sections').split(',').filter(Boolean), ajoutee = (j, k) => sectionsDe(j).includes(k), retiree = (j, k) => sectionsDe(j).includes(`-${k}`);
/** mode : 'k' ajoutée, '-k' retirée. Rien n'est jamais effacé. */
const reglerSection = (j, k, mode) => ecrireChamp(j, '_sections', [...sectionsDe(j).filter(x => x !== k && x !== `-${k}`), mode].join(','));
const estMer = j => /\bmer\b|marin|côti|voile|surf/i.test(enTete(j, 'activite')) || ajoutee(j, 'mer');
const estRiviere = j => (/canot|canoë|rivière|eau.vive|raft|\blac\b|kayak|pagaie|pack/i.test(enTete(j, 'activite')) && !/\bmer\b|marin/i.test(enTete(j, 'activite'))) || ajoutee(j, 'riviere');
const estLacSeul = j => /\blac\b/i.test(enTete(j, 'activite')) && !/rivière|eau.vive|raft/i.test(enTete(j, 'activite'));
const estEau = j => estMer(j) || estRiviere(j), estPortage = s => /^portage/i.test(lire(s, 'mode').trim());
const reglage = (j, k) => lire(j, k) || repris(k)(j) || '';
const rythmes = j => ({ montee: C.parseRythme(reglage(j, 'rythmeMontee'), 60), descente: C.parseRythme(reglage(j, 'rythmeDescente'), 20), pct: C.parsePourcent(reglage(j, 'majoration')) });
/** Temps estimé en minutes : seulement si la distance, les dénivelés et la vitesse sont clairs. */
function estimeAuto(j, s) {
  const den = k => (lire(s, k).trim() ? C.parseDeniv(lire(s, k)) : 0);
  const o = { distance: C.parseDist(lire(s, 'distance')), dplus: den('dplus'), dmoins: den('dmoins'), vitesse: C.parseVitesse(lire(s, 'vitesse') || reglage(j, estPortage(s) ? 'vitessePortage' : 'vitesseBase')), ...rythmes(j) };
  if (estPortage(s)) return C.estimerPortage({ ...o, trajets: lire(s, 'trajets').trim() ? +lire(s, 'trajets').trim() : 1 });
  return estEau(j) ? C.estimerEau({ ...o, courant: C.parseCourant(lire(s, 'courant')) }) : C.estimer(o);
}
const estimeTxt = (j, s) => { const a = lire(s, 'estime') ? null : estimeAuto(j, s); return lire(s, 'estime') || (a !== null ? C.fmtDuree(a) : ''); };
const calculs = j => C.itineraire(segments(j).map(s => ({ ...s.f, estimeAuto: estimeAuto(j, s) })), { depart: lire(j, 'depart'), dinerDebut: lire(j, 'dinerDebut'), dinerFin: lire(j, 'dinerFin') });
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

function declinaisonJour(j) {
  const d = dateJour(j), p = positionJour(j), x = d && p ? declinaison(d, p.pos) : null;
  return x === null ? null : { t: `${C.fmtNum(Math.abs(x), 1)}° ${x < 0 ? 'Ouest' : 'Est'}`, nom: p.nom.replace('quelques minutes', 'quelques dixièmes') };
}
/** Tendances calculées à partir du relevé précédent (30 min à 12 h plus tôt). */
function tendancesAuto(r) {
  const j = S.recs.get(r.parent), dj = dateJour(j), p = precedent(j), res = {}; if (!dj) return res;
  const abs = (x, jx) => { const d = dateDe(x, jx), m = C.parseHeure(lire(x, 'heure')); return d && m !== null ? C.ecartJours(dj, d) * 1440 + m : null; }, ici = abs(r, j); if (ici === null) return res;
  const avant = [...enfants(j.id, 'meteo').map(x => [x, abs(x, j)]), ...(p ? enfants(p.id, 'meteo').map(x => [x, abs(x, p)]) : [])].filter(([x, a]) => x !== r && a !== null && a < ici).sort((a, b) => b[1] - a[1]);
  for (const [k, lit] of [['temp', C.parseTemp], ['pression', C.parsePression]]) {
    const v = lit(lire(r, k)), x = v !== null && avant.find(([y, a]) => lit(lire(y, k)) !== null && ici - a >= 30), t = x && C.tendance(lit(lire(x[0], k)), v, ici - x[1], C.SEUILS[k]);
    if (t) res[`${k}Tend`] = { t, depuis: lire(x[0], 'heure') };
  }
  return res;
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
  stock.set('sauvegarde', String(Date.now())); actualiser(); toast(S.estComplet() || S.estIgnoree() ? `Envoyé dans Téléchargements : ${nom}` : 'Sauvegarde incomplète : certaines sorties ne sont pas encore chargées.');
}
const quand = ms => { const d = new Date(+ms), t = C.fmtHeure(d.getHours() * 60 + d.getMinutes()); return C.iso(d) === auj() ? `aujourd’hui à ${t}` : `${C.fmtDate(C.iso(d))} à ${t}`; };
const blocSauvegarde = () => h('div', { class: 'rang' }, h('button', { class: 'btn', onclick: sauvegarder }, 'Sauvegarder'),
  vivant(() => h('span', { class: 'doux' }, stock.get('sauvegarde') ? `Dernière sauvegarde : ${quand(stock.get('sauvegarde'))}` : 'Aucune sauvegarde faite sur cet appareil')));

function ligneSync() {
  const e = Sync.etat; if (!e.actif) return null; const n = e.compte ? Sync.nbAEnvoyer() : 0;
  return h('p', { class: 'doux' }, e.travaille ? 'Synchronisation en cours' : e.erreur || (n ? `${n} fiche${n > 1 ? 's' : ''} à envoyer` : e.quand ? `Synchronisé ${quand(e.quand)}` : 'Synchronisation au prochain réseau'), e.erreur && n ? ` ${n} fiche${n > 1 ? 's' : ''} à envoyer.` : '');
}
/** Le module de connexion se charge avant le clic : sinon Chrome bloque la fenêtre de Google. */
function sectionSync() {
  Sync.charger();
  return [h('h2', {}, 'Synchronisation'), vivant(() => { const e = Sync.etat;
    if (e.compte) return [h('p', {}, `Connecté : ${e.compte.email}`), ligneSync(), h('div', { class: 'rang' }, h('button', { class: 'btn', onclick: () => Sync.tour() }, 'Synchroniser maintenant'), h('button', { class: 'btn lien', onclick: () => { if (confirm('Se déconnecter ? Tes sorties restent sur cet appareil et dans Firebase.')) Sync.deconnecter(); } }, 'Se déconnecter'))];
    return [h('p', {}, 'Connecte le même compte Google sur ton téléphone et ton ordinateur. L’app fonctionne pareil sans connexion.'), e.erreur && h('p', {}, h('b', {}, e.erreur)), h('div', {}, h('button', { class: 'btn fort', disabled: !e.pret, onclick: () => Sync.connecter() }, e.pret ? 'Se connecter avec Google' : navigator.onLine ? 'Préparation…' : 'Demande du réseau'))]; })];
}

// ---------- Pages
const NOUVEAU = '1.8.0';
/** Anciennes sorties pas encore récupérées : le dire, sans bloquer l'app. */
const avisIncomplet = () => vivant(() => !S.estComplet() && !S.estIgnoree() && h('div', { class: 'avis' }, h('p', {}, h('b', {}, 'D’anciennes sorties ne sont pas encore récupérées.')), h('p', {}, 'L’app fonctionne : ce que tu écris maintenant est enregistré. Les anciennes ne sont pas effacées, et l’app réessaie à chaque ouverture.'),
  h('button', { class: 'btn', onclick: () => { S.ignorerAncienne(true); page(); toast('Avis caché. Rien n’a été effacé.', () => { S.ignorerAncienne(false); page(); }); } }, 'Continuer sans elles'), h('p', { class: 'doux' }, `Étape : ${S.etape}. Version ${NOUVEAU}`)));
function accueil() {
  const l = S.sorties().sort((a, b) => (dateJour(joursDe(b)[0] || {f:{}, parent: b.id}) || '').localeCompare(dateJour(joursDe(a)[0] || {f:{}, parent: a.id}) || '')), j = jourActuel();
  return [h('div', { class: 'rang' }, h('h1', {}, 'Sorties'), h('button', { class: j ? 'btn' : 'btn fort', style: 'margin-left:auto', onclick: nouvelleSortie }, 'Nouvelle sortie')),
    j && h('a', { class: 'btn fort encours', href: `#/jour/${j.id}` }, 'Ouvrir la journée en cours', h('small', {}, nomSortie(sortieDe(j)))),
    avisIncomplet(), l.length ? h('ul', { class: 'liste' }, l.map(s => h('li', {}, h('a', { class: 'ligne', href: `#/sortie/${s.id}` }, h('h3', {}, nomSortie(s)), h('p', { class: 'doux' }, [datesSortie(s), lire(s, 'activite')].filter(Boolean).join(', '))))))
      : (S.estComplet() || S.estIgnoree()) && h('p', {}, 'Aucune sortie pour l’instant. Crée la première, ou importe une sauvegarde dans les réglages.'),
    installer && h('button', { class: 'btn', onclick: async () => { const e = installer; installer = null; await e.prompt(); page(); } }, 'Installer sur cet appareil'), h('div', {}, l.length > 0 && blocSauvegarde(), vivant(ligneSync))];
}
function pageSortie(s) {
  const l = joursDe(s), infos =
    h('div', { class: 'grille' }, champ(s, 'nom', 'Nom de la sortie', { ex: 'Traversée des monts Groulx' }), champ(s, 'lieu', 'Lieu', { ex: 'Monts Groulx' }),
      champ(s, 'activite', 'Activité', { ex: 'Randonnée' }), champ(s, 'responsable', 'Responsable de sortie'),
      champ(s, 'secteur', 'Coordonnées du secteur', { position: true, ex: '19U 554 800 E, 5 702 200 N', aide: 'Facultatif. Sert à calculer le lever et le coucher du soleil.' }),
      champ(s, 'debut', 'Début', { date: true, ex: 'JJ MM AAAA' }), champ(s, 'fin', 'Fin', { date: true, ex: 'JJ MM AAAA' }),
      champ(s, 'groupe', 'Groupe', { long: true, classe: 'large', aide: 'Initiales ou prénoms seulement, notes de santé courtes. Garde les fiches médicales ailleurs.' }));
  return [h('h1', {}, vivant(() => S.recs.has(s.id) || !S.vide(s) ? nomSortie(s) : 'Nouvelle sortie')), !l.length && infos,
    l.length ? [vivant(() => h('p', { class: 'doux' }, [datesSortie(s), lire(s, 'lieu'), lire(s, 'activite')].filter(Boolean).join(', '))), h('h2', {}, 'Jours'), h('ul', { class: 'liste' }, l.map((j, i) => h('li', {}, h('a', { class: 'ligne', href: `#/jour/${j.id}` }, h('h3', {}, `Jour ${i + 1}`),
      vivant(() => h('p', { class: 'doux' }, [dateJour(j) ? C.fmtDate(dateJour(j)) : lire(j, 'date') || 'Date à préciser', [departDe(j, 'nom'), arrivee(j, 'nom')].filter(Boolean).join(' vers ')].filter(Boolean).join(', '))))))),
    h('div', { class: 'rang' }, h('button', { class: 'btn', onclick: () => { ajouterJour(s); page(); } }, 'Ajouter un jour'),
      l.length > 1 && h('button', { class: 'btn lien', onclick: () => effacer(l.at(-1), `Jour ${l.length}`) }, `Supprimer le jour ${l.length}`)), section(`${s.id}-infos`, 'Renseignements de la sortie', false, infos), h('div', {}, h('button', { class: 'btn', onclick: () => pdf(joursDe(s), nomSortie(s)) }, l.length > 1 ? `PDF de la sortie (${l.length} jours)` : 'PDF de la sortie')), blocSauvegarde()]
      : h('div', {}, h('button', { class: 'btn fort', onclick: () => creerJours(s) }, vivant(() => { const a = C.parseDate(lire(s, 'debut')), b = C.parseDate(lire(s, 'fin')), n = a && b ? C.ecartJours(a, b) + 1 : 1; return n > 1 && n <= 60 ? `Créer les ${n} jours` : 'Créer la journée'; }))),
    S.recs.has(s.id) && h('div', {}, h('button', { class: 'btn lien', onclick: () => { if (confirm(`Supprimer « ${nomSortie(s)} » et ses ${l.length} jour(s) ? Elle restera dans la corbeille, dans les réglages.`)) effacer(s, nomSortie(s), '#/'); } }, 'Supprimer la sortie'))];
}
const AEQ = M.AEQ.map(([v]) => [v]);
const lieu = (j, p, extra = {}) => [champ(j, `${p}_nom`, 'Endroit', extra.nom), champ(j, `${p}_coord`, 'Coordonnées', { ex: '19U 554 800 E, 5 702 200 N', position: true, nad: () => /nad\s*-?\s*27/i.test(reglage(j, 'geodesie')), ...extra.coord }),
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
  for (const k of ['cartes', 'geodesie', 'guides']) f[k] = () => repris(k)(j);
  f.declinaison = () => repris('declinaison')(j) || declinaisonJour(j)?.t;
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
  const neiges = [...enfants(j.id, 'neige'), ...enfants(j.id, 'essai')].sort((a, b) => cle(a) - cle(b)).map(r => ({ quand: lire(r, 'heure'), t: [texteNeige(r), lire(r, 'coord')].filter(Boolean).join(', ') }));
  const eaux = [...(voirMer(j) ? ['mer'] : []), ...(voirRiviere(j) ? ['rapide', 'portage'] : [])].flatMap(t => enfants(j.id, t)).sort((a, b) => cle(a) - cle(b)).map(r => ({ quand: lire(r, 'heure'), t: [texteEau(r), lire(r, 'coord'), lire(r, 'coordFin')].filter(Boolean).join(', ') }));
  if (dj && voirMer(j) && !lire(j, 'lune')) x.lune = { t: Eau.lune(dj), a: true };
  for (const k of ['embarcations', 'vetements', 'limiteVent', 'limiteVagues']) if (!lire(j, k) && repris(k)(j)) x[k] = { t: repris(k)(j), a: true };
  const ski = voirNeige(j);
  return {
    rando: voirRando(j), ski, neiges, eaux, mer: voirMer(j), riviere: voirRiviere(j), titre: nomSortie(s), sous: `Jour ${i + 1} de ${l.length}${dj ? `, ${C.fmtDate(dj)}` : ''}`, numero: `${i + 1} de ${l.length}`, v: new Proxy(x, { get: (o, k) => o[k] || '' }), unites: (t, u) => (t ? unite(t, u) : ''),
    segments: segs.map((g, n) => ({ nom: lire(g, 'nom'), coord: lire(g, 'coord'), azimut: lire(g, 'azimut'), distance: unite(lire(g, 'distance'), 'm'), deniv: pm(unite(lire(g, 'dplus'), 'm'), unite(lire(g, 'dmoins'), 'm')), terrain: lire(g, 'terrain'), estime: lire(g, 'estime') || { t: estimeTxt(j, g), a: true }, reel: lire(g, 'reel') || (c.segs[n].calc !== null ? { t: C.fmtDuree(c.segs[n].calc), a: true } : '') })),
    totaux: { distance: somme(c.distance, C.fmtKm), estime: somme(c.estime, C.fmtDuree), reel: somme(c.reel, C.fmtDuree), note: flou ? `${flou} valeur${flou > 1 ? 's' : ''} non comptée${flou > 1 ? 's' : ''}, nombre pas clair` : '',
      deniv: c.dplus.n || c.dmoins.n ? { t: [c.dplus.n && `+${C.fmtNum(c.dplus.t)} m`, c.dmoins.n && `-${C.fmtNum(c.dmoins.t)} m`].filter(Boolean).join('\n'), a: true } : '' },
    meteo: choisis.map(o => o && { ...Object.fromEntries(['temp', 'tempTend', 'ciel', 'nuages', 'precip', 'vent', 'ventDir', 'pressionTend', 'texte'].map(k => [k, lire(o.r, k)])), auto: Object.fromEntries(Object.entries(tendancesAuto(o.r)).map(([k, x]) => [k, x.t])), heureTxt: o.quand, pressionTxt: pressionTxt(lire(o.r, 'pression')) }),
    autresReleves: releves.filter(o => !choisis.includes(o)).map(o => ({ quand: o.quand || 'Sans heure', t: texteMeteo(o.r, true) })),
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

const versJour = (x, nom, d) => (x ? h('a', { class: 'ico', href: `#/jour/${x.id}`, 'aria-label': nom, title: nom }, M.svg(`<path d="${d}"/>`)) : h('span', { class: 'ico vide', 'aria-hidden': 'true' }));
function pageJour(j) {
  const s = sortieDe(j), l = joursDe(s), i = l.indexOf(j), direct = enDirect(j), heure = { heure: () => direct }, H = new Date().getHours();
  // Ce qui est déjà noté décide des sections ouvertes ; l'heure ne sert que d'appoint
  const parti = !!lire(j, 'depart') || segments(j).some(x => lire(x, 'arrivee')), rentre = !!lire(j, 'arrivee') || (parti && segments(j).length > 0 && !prochain(j)), avantDepart = direct && !parti;
  const futur = (dateJour(j) || '') > auj(), du = k => ({ calc: () => lire(s, k), source: 'Repris de la sortie' }), hier = k => ({ calc: () => repris(k)(j), source: 'Repris du jour précédent' });
  const veille = k => ({ calc: () => depuisVeille(j, k), source: 'Repris de l’arrivée de la veille' }), dernier = k => ({ calc: () => (lire(segments(j).at(-1), k) || null), source: 'Repris du dernier point' });
  const tot = () => calculs(j), au = autos(j);
  const soleilChamp = (k, t) => champ(j, `soleil${t}`, `${t} du soleil`, { heure: () => false, calc: () => soleilJour(j)?.[k] || null, source: () => `Calculé pour ${soleilJour(j)?.nom}` });
  return [
    h('div', { class: 'haut' }, h('div', { class: 'rang' }, h('h1', {}, `Jour ${i + 1} de ${l.length}`), l.length > 1 && h('span', { style: 'margin-left:auto', class: 'rang' }, versJour(l[i - 1], 'Jour précédent', 'M14.500 6l-6 6 6 6'), versJour(l[i + 1], 'Jour suivant', 'M9.500 6l6 6-6 6'))),
      vivant(() => h('p', { class: 'doux' }, [dateJour(j) ? C.fmtDate(dateJour(j)) : lire(j, 'date') || 'Date à préciser', enTete(j, 'lieu'), enTete(j, 'activite')].filter(Boolean).join(', '))),
      vivant(() => { const x = soleilJour(j), a = lire(j, 'soleilLever') || x?.lever, b = lire(j, 'soleilCoucher') || x?.coucher; return (a || b) && h('p', { class: 'doux' }, [a && `Lever du soleil ${a}`, b && `coucher ${b}`].filter(Boolean).join(', ')); })),
    h('div', { class: 'gauche' }, vivant(() => demiTour(j)), vivant(() => limites(j)), vivant(() => blocMarees(j)), vivant(() => panneau(j, direct)), h('h2', {}, 'Déroulement'), vivant(() => fil(j)), h('button', { class: 'btn', style: 'justify-self:start', onclick: () => pdf([j], `${nomSortie(s)} jour ${i + 1}${dateJour(j) ? ` ${dateJour(j)}` : ''}`) }, 'PDF de la journée'), blocSauvegarde()),
    h('div', { class: 'droite' },
      section(`${j.id}-plan`, 'Plan de la journée', futur, h('div', { class: 'grille' },
        champ(j, 'date', 'Date', { date: true, calc: () => au.date(), source: 'Selon le début de la sortie' }),
        champ(j, 'lieu', 'Lieu', du('lieu')), champ(j, 'activite', 'Activité', du('activite')), champ(j, 'responsable', 'Responsable de sortie', du('responsable')),
        champ(j, 'cartes', 'Références des cartes', { ex: '1:50 000, 22N/08', ...hier('cartes') }), champ(j, 'declinaison', 'Déclinaison magnétique', { ex: '19° Ouest', calc: () => au.declinaison(), source: () => (repris('declinaison')(j) ? 'Repris du jour précédent' : `Calculé pour ${declinaisonJour(j)?.nom}`) }),
        champ(j, 'geodesie', 'Système géodésique', { ex: 'NAD83 / WGS84', ...hier('geodesie') }), champ(j, 'guides', 'Guides de référence', hier('guides')), champ(j, 'azimutSecours', 'Azimut de secours', { ex: '270°, vers la route 389' }),
        champ(j, 'planif', 'Risques et obstacles anticipés', { long: true, classe: 'large' }))),
      section(`${j.id}-iti`, 'Itinéraire', futur || (!segments(j).length && !(direct && parti)), h('div', { class: 'grille' }, champ(j, 'dep_nom', 'Point de départ', veille('nom')), champ(j, 'dep_coord', 'Coordonnées', { position: true, nad: () => /nad\s*-?\s*27/i.test(reglage(j, 'geodesie')), ...veille('coord') }), champ(j, 'dep_alt', 'Altitude de départ (m)', veille('alt')), champ(j, 'dep_terrain', 'Terrain et risques au départ')),
        h('details', { class: 'choix' }, h('summary', {}, 'Réglages du temps estimé'), h('div', { class: 'grille' },
          estEau(j) && champ(j, 'vitessePortage', 'Vitesse en portage (km/h)', { ...hier('vitessePortage'), puces: [['2,5', 'bon sentier'], ['1,5', 'sentier difficile']] }),
          champ(j, 'vitesseBase', estEau(j) ? 'Vitesse sur l’eau (km/h)' : 'Vitesse de base (km/h)', { ...hier('vitesseBase'), classe: 'large', aide: 'Sans elle, aucun temps n’est estimé.', puces: estEau(j) ? [['3,5', 'canot chargé, lac'], ['4,5', 'kayak de mer chargé']] : [['4,5', 'sentier plat, charge légère'], ['2,5', 'sentier, sac d’expédition'], ['2', 'hors sentier dégagé'], ['1', 'terrain dense, à la boussole']] }),
          champ(j, 'rythmeMontee', 'Minutes par 330 m de montée', { ex: '60', ...hier('rythmeMontee') }), champ(j, 'rythmeDescente', 'Minutes par 330 m de descente', { ex: '20', ...hier('rythmeDescente'), aide: 'En ski, la descente n’ajoute souvent rien : mets 0.' }),
          champ(j, 'majoration', 'Correction des distances', { ex: '0 %', ...hier('majoration'), puces: [['+20 %', 'mesurées sur une carte']], aide: 'Seulement pour le temps. Rien à ajouter si la distance vient d’un tracé GPX.' }))),
        segments(j).map((x, n, t) => segment(j, x, n, t.length, heure)),
        h('div', {}, h('button', { class: 'btn', onclick: () => { segments(j).forEach(y => plier(y.id, false)); const x = ajouterSegment(j); plier(x.id, true); plier(`${j.id}-iti`, true); page(); const e = document.getElementById(x.id); e.scrollIntoView({ block: 'center' }); e.querySelector('input').focus(); } }, 'Ajouter un segment'), ' ', boutonTrace(j)),
        vivant(() => { const c = tot(), f = (t, o, g) => (o.n || o.flou) ? h('span', {}, h('span', {}, `${t} `), g(o.t), o.flou ? ` (${o.flou} valeur${o.flou > 1 ? 's' : ''} non comptée${o.flou > 1 ? 's' : ''}, nombre pas clair)` : '') : null;
          const x = [f('Distance', c.distance, C.fmtKm), f('Montée', c.dplus, n => `+${C.fmtNum(n)} m`), f('Descente', c.dmoins, n => `-${C.fmtNum(n)} m`), f('Temps estimé', c.estime, C.fmtDuree), f('Temps réel', c.reel, C.fmtDuree)].filter(Boolean); return x.length ? h('div', { class: 'totaux' }, x) : null; }),
        vivant(() => { const c = tot(), n = segments(j).length, x = n && !estEau(j) && c.reel.n === n && c.distance.n === n && !c.dplus.flou && !c.dmoins.flou ? C.vitesseDeduite({ distance: c.distance.t, dplus: c.dplus.t, dmoins: c.dmoins.t, reel: c.reel.t, ...rythmes(j) }) : null;
          return x && x < 15 ? h('p', { class: 'doux' }, `Tes temps réels correspondent à une vitesse de base de ${C.fmtNum(x, 1)} km/h. Sers-t’en pour ta prochaine estimation sur un terrain semblable.`) : null; }),
        h('div', { class: 'grille' }, champ(j, 'distance', 'Distance parcourue (km)', { calc: () => au.distance(), source: 'Somme des segments' }),
          champ(j, 'vitesse', 'Vitesse moyenne de déplacement (km/h)', { calc: () => au.vitesse()}),
          champ(j, 'vitesseGlobale', 'Vitesse globale, arrêts compris (km/h)', { calc: () => au.vitesseGlobale()}))),
      section(`${j.id}-matin`, 'Matin et départ', avantDepart && H < 14, h('div', { class: 'grille' }, champ(j, 'lever', 'Heure du lever', heure), champ(j, 'depart', 'Heure du départ', heure), lieu(j, 'dep', { nom: veille('nom'), coord: veille('coord'), alt: veille('alt'), eau: veille('eau'), site: veille('site'), zone: veille('zone') }))),
      section(`${j.id}-prev`, 'Prévisions et soleil', false, h('div', { class: 'grille' }, champ(j, 'bulletin', 'Bulletin météo', { long: true, ex: 'AM, PM, soir, nuit' }), champ(j, 'interpretation', 'Mon interprétation sur le terrain', { long: true }), soleilChamp('lever', 'Lever'), soleilChamp('coucher', 'Coucher'), vivant(() => !soleilJour(j) && h('p', { class: 'doux large' }, !dateJour(j) ? 'Le soleil se calcule dès que la date de la journée est claire.' : 'Pour calculer le soleil, écris des coordonnées complètes (avec la zone, comme 19U) ou utilise ta position dans la page de la sortie.')))),
      section(`${j.id}-diner`, 'Dîner', direct && parti && !rentre && !lire(j, 'dinerFin') && H >= 11 && H < 14, h('div', { class: 'grille' }, champ(j, 'dinerDebut', 'Début', heure), champ(j, 'dinerFin', 'Fin', heure), lieu(j, 'din'))),
      vivantSections(j, avantDepart || futur, heure),
      voirNeige(j) && sectionNeige(j, avantDepart || futur, heure),
      voirRando(j) && section(`${j.id}-rando`, 'Randonnée', false, h('div', { class: 'grille' }, champ(j, 'sentiers', 'Nom et numéro des sentiers'), champ(j, 'pente', 'Degré de pente'), champ(j, 'etatSentier', 'État du sentier', { long: true, ex: 'Sec, boueux, enneigé, glacé, arbres tombés' }), champ(j, 'autres', 'Autres données', { long: true })), boutonRetirer(j, 'rando', 'Randonnée', () => pleinDe.rando(j))),
      section(`${j.id}-camp`, 'Camp et arrivée', direct && (rentre || H >= 16), h('div', { class: 'grille' }, champ(j, 'arriveeEstimee', 'Arrivée estimée', { calc: () => au.arriveeEstimee()}), champ(j, 'arrivee', 'Heure d’arrivée', { ...heure, calc: () => au.arrivee(), source: 'Heure du dernier point' }), lieu(j, 'arr', { nom: dernier('nom'), coord: dernier('coord') }))),
      section(`${j.id}-bilan`, 'Bilan de la journée', false, champ(j, 'retro', 'Risques et obstacles rencontrés, observations', { long: true }), champ(j, 'commentaires', 'Autres informations et commentaires', { long: true, ex: 'Rapport d’accident n°, équipement à réparer, suivi d’une demande' })),
      autresSections(j))];
}
function boutonTrace(j) {
  const f = h('input', { type: 'file', hidden: true, 'aria-label': 'Fichier du tracé', onchange: async () => {
    const x = f.files[0]; f.value = ''; if (!x) return;
    if (x.size > 30e6) return toast('Ce fichier est trop gros (plus de 30 Mo).');
    try { fenetreTrace(j, Trace.lire(await x.text())); } catch (e) { toast(e.message); }
  } });
  return [f, h('button', { class: 'btn', onclick: () => f.click() }, 'Importer un tracé')];
}
/** Aperçu d'un tracé GPX ou CalTopo : on choisit les points, rien n'est écrit avant « Importer ». */
function fenetreTrace(j, { lignes, reperes }) {
  const avant = segments(j), corps = h('div', { style: 'display:grid;gap:14px' }), km = m => C.fmtNum(m / 1000, 1) + ' km';
  let n = 0, inverse = false, ajouter = avant.length > 0, t, gardes;
  const long = l => Trace.passages(l.pts, []).cum.at(-1);
  const charger = () => { const pts = inverse ? [...lignes[n].pts].reverse() : lignes[n].pts; t = { pts, ...Trace.passages(pts, reperes) }; gardes = new Set(t.points.map((_, i) => i)); dessiner(); };
  const choix = () => { const l = t.points.filter((_, i) => gardes.has(i)); return l.slice(1).map((p, i) => { const x = Trace.troncon(t.pts, t.cum, l[i].s, p.s); return { ...x, de0: x.de, de: l[i], vers: p }; }); };
  const puce = (txt, on, clic) => h('button', { type: 'button', class: 'puce', 'aria-pressed': String(on), onclick: clic }, txt);
  function dessiner() {
    const s = choix(), d = s.reduce((a, x) => a + x.distance, 0), alt = s.length && s.every(x => x.deniv), titre = p => p.nom + (p.retour && !p.bout ? ' (retour)' : '');
    corps.replaceChildren(...[
      lignes.length > 1 && h('div', {}, h('h3', {}, 'Quel tracé ?'), h('div', { class: 'puces' }, lignes.map((l, i) => puce(`${l.nom || `Tracé ${i + 1}`}, ${km(long(l))}`, i === n, () => { n = i; charger(); })))),
      dessin(t, gardes), h('div', { class: 'puces' }, puce('Inverser le sens', inverse, () => { inverse = !inverse; charger(); })),
      h('div', {}, h('h3', {}, 'Points à garder'), h('p', { class: 'doux' }, 'Le premier coché devient le départ, le dernier l’arrivée. Pour une sortie de plusieurs jours, garde seulement les points de cette journée.'),
        h('ul', { class: 'liste' }, t.points.map((p, i) => h('li', {}, h('label', { class: 'coche' }, h('input', { type: 'checkbox', checked: gardes.has(i), onchange: e => { e.target.checked ? gardes.add(i) : gardes.delete(i); dessiner(); } }), h('span', {}, titre(p)), h('span', { class: 'doux' }, km(p.s))))))),
      t.loin > 0 && h('p', { class: 'doux' }, `${t.loin} repère${t.loin > 1 ? 's' : ''} à plus de 100 m du tracé, laissé${t.loin > 1 ? 's' : ''} de côté.`),
      h('p', {}, h('b', {}, s.length ? `${s.length} segment${s.length > 1 ? 's' : ''}, ${km(d)}${alt ? `, +${C.fmtNum(s.reduce((a, x) => a + x.deniv.plus, 0))} m, -${C.fmtNum(s.reduce((a, x) => a + x.deniv.moins, 0))} m` : ''}` : 'Coche au moins deux points.')),
      s.length > 0 && !alt && h('p', { class: 'doux' }, 'Ce fichier ne contient pas l’altitude : le dénivelé sera à écrire à la main.'),
      avant.length > 0 && h('div', { class: 'puces' }, puce(`Ajouter après les ${avant.length} segments actuels`, ajouter, () => { ajouter = true; dessiner(); }), puce('Remplacer les segments actuels', !ajouter, () => { ajouter = false; dessiner(); })),
      h('div', { class: 'fin' }, h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Annuler'), h('button', { type: 'button', class: 'btn fort', disabled: !s.length, onclick: () => { dlg.close(); ecrireTrace(j, s, ajouter ? [] : avant); } }, 'Importer')),
    ].filter(Boolean));
  }
  const dlg = h('dialog', { class: 'heure', 'aria-label': 'Importer un tracé' }, h('h2', {}, 'Importer un tracé'), corps);
  dlg.addEventListener('close', () => dlg.remove()); charger(); document.body.append(dlg); dlg.showModal(); dlg.scrollTop = 0;
}
function dessin(t, gardes) {
  const pas = Math.max(1, Math.floor(t.pts.length / 600)), l = t.pts.filter((_, i) => i % pas === 0 || i === t.pts.length - 1), k = Math.cos(l[0][0] * Math.PI / 180);
  const X = l.map(p => p[1] * k), Y = l.map(p => -p[0]), x0 = Math.min(...X), y0 = Math.min(...Y), e = Math.max(Math.max(...X) - x0, (Math.max(...Y) - y0) * 1.9, 1e-6), f = (x, y) => [(12 + (296 - (Math.max(...X) - x0) / e * 296) / 2 + (x - x0) / e * 296).toFixed(1), (12 + (y - y0) / e * 296).toFixed(1)], ht = Math.max(60, 24 + (Math.max(...Y) - y0) / e * 296);
  const c = t.points.map((p, i) => { const q = Trace.position(t.pts, t.cum, p.s), [a, b] = f(q[1] * k, -q[0]); return `<circle cx="${a}" cy="${b}" r="5" class="${gardes.has(i) ? 'garde' : 'laisse'}"/>`; }).join('');
  const s = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 ${ht.toFixed(0)}" class="apercu" role="img" aria-label="Forme du tracé, nord en haut"><polyline points="${l.map((_, i) => f(X[i], Y[i]).join(',')).join(' ')}"/>${c}</svg>`, 'image/svg+xml').documentElement; return document.importNode(s, true);
}
function ecrireTrace(j, s, retirer) {
  const date = dateJour(j) || auj(), arr = x => String(Math.round(x)), dep = {}, d0 = s[0].de, premiers = !segments(j).length || retirer.length;
  const az = x => { if (x.cap === null) return ''; const d = declinaison(date, x.de), m = Math.round(x.cap - (d ?? 0) + 360) % 360; return d === null ? `${m}° (vrai)` : `${m}°`; };
  if (premiers) { if (!d0.bout) dep.dep_nom = d0.nom; dep.dep_coord = Sol.versUtm(s[0].de0[0], s[0].de0[1]); if (s[0].de0[2] !== null) dep.dep_alt = arr(s[0].de0[2]); }
  const ecrits = Object.entries(dep).filter(([k, v]) => v && !lire(j, k)); retirer.forEach(S.supprimer);
  const neufs = s.map(x => ajouterSegment(j, { nom: x.vers.bout ? 'Arrivée' : x.vers.nom, coord: Sol.versUtm(x.a[0], x.a[1]), azimut: az({ ...x, de: x.de0 }), distance: arr(x.distance / 10) + '0', ...(x.deniv ? { dplus: arr(x.deniv.plus), dmoins: arr(x.deniv.moins) } : {}) }));
  ecrits.forEach(([k, v]) => ecrireChamp(j, k, v)); page(); montrer(`${j.id}-iti`);
  toast(`${neufs.length} segment${neufs.length > 1 ? 's' : ''} importé${neufs.length > 1 ? 's' : ''}`, () => { neufs.forEach(S.supprimer); retirer.forEach(S.restaurer); ecrits.forEach(([k]) => ecrireChamp(j, k, '')); page(); });
}
/** Départ + temps estimés + dîner noté (sans le dîner s'il n'est pas noté). */
function arriveeEstimee(j) {
  const c = calculs(j), d = C.parseHeure(lire(j, 'depart')), a = C.parseHeure(lire(j, 'dinerDebut')), b = C.parseHeure(lire(j, 'dinerFin')), n = segments(j).length;
  if (d === null || !n || c.estime.n < n) return null; return C.fmtHeure(d + c.estime.t + (a !== null && b !== null && b > a ? b - a : 0));
}
function segment(j, s, n, total, heure) {
  const den = (k, x) => lire(s, k).trim() && `${x}${unite(lire(s, k).replace(/^\s*[+\-−–]\s*/, ''), 'm')}`;
  const resume = () => [`${n + 1}. ${lire(s, 'nom') || 'Point sans nom'}`, insecable([lire(s, 'distance') && unite(lire(s, 'distance'), 'm'), den('dplus', '+'), den('dmoins', '-'), estimeTxt(j, s), lire(s, 'arrivee') && `arrivé à ${lire(s, 'arrivee')}`].filter(Boolean).join(', ') || 'À remplir')];
  return repli(s.id, 'seg', resume, h('div', { class: 'rang' },
    n > 0 && h('button', { class: 'btn petit', onclick: () => deplacer(j, s, -1) }, 'Monter'), n < total - 1 && h('button', { class: 'btn petit', onclick: () => deplacer(j, s, 1) }, 'Descendre'),
    h('button', { class: 'btn petit lien', onclick: () => effacer(s, `Segment ${n + 1}`) }, 'Supprimer')),
  h('div', { class: 'grille' }, champ(s, 'nom', 'Jusqu’à', { classe: 'large', ex: 'Lac, intersection, sommet' }), champ(s, 'coord', 'Coordonnées UTM', { ex: '574 032', position: true, nad: () => /nad\s*-?\s*27/i.test(reglage(j, 'geodesie')) }), champ(s, 'azimut', 'Azimut magnétique'), champ(s, 'distance', 'Distance (m)', { ex: '4500 ou 4,5 km' }),
    champ(s, 'dplus', 'Dénivelé + (m)'), champ(s, 'dmoins', 'Dénivelé - (m)'), estEau(j) && champ(s, 'mode', 'Type de segment', { ex: 'Eau', puces: [['Eau'], ['Portage']] }), estEau(j) && champ(s, 'courant', 'Courant (km/h)', { ex: '+2 aide, -2 ralentit' }), estEau(j) && champ(s, 'trajets', 'Portage : nombre de trajets', { ex: '1', puces: [['1', 'tout d’un coup'], ['3', 'deux charges']] }),
    champ(s, 'vitesse', estEau(j) ? 'Vitesse (km/h)' : 'Vitesse de base (km/h)', { calc: () => reglage(j, estPortage(s) ? 'vitessePortage' : 'vitesseBase'), source: 'Repris de la journée' }), champ(s, 'estime', 'Temps estimé', { ex: '2 h 15', calc: () => { const x = estimeAuto(j, s); return x === null ? null : C.fmtDuree(x); }, source: 'Calculé, sans les pauses' }), champ(s, 'terrain', 'Terrain et sources de risque', { classe: 'large', ex: 'Sentier en forêt, boueux, montée modérée' }),
    champ(s, 'arrivee', 'Arrivé à', heure), champ(s, 'reparti', 'Reparti à', heure), champ(s, 'reel', 'Temps réel', { calc: () => { const x = calculs(j).segs[segments(j).indexOf(s)]; return x?.calc != null ? C.fmtDuree(x.calc) : null; }, source: 'Calculé sans le dîner' })));
}
function demiTour(j) {
  const t = lire(j, 'demiTour'), m = C.parseHeure(t), d = new Date(); if (!t) return null;
  const passe = m !== null && dateJour(j) === auj() && !lire(j, 'arrivee') && d.getHours() * 60 + d.getMinutes() >= m; return h('p', { class: passe ? 'alerte' : 'demi' }, passe ? `Heure de demi-tour passée : ${t}` : `Demi-tour à ${t}`);
}
function panneau(j, direct) {
  const l = segments(j), s = prochain(j), i = l.indexOf(s), fait = s ? l[i - 1] : l.at(-1);
  if (!l.length) return h('div', { class: 'rang sanspoint' }, h('p', { class: 'doux' }, 'Aucun point prévu.'), h('button', { class: 'btn petit', onclick: () => montrer(`${j.id}-iti`) }, 'Préparer l’itinéraire'));
  if (!s) return h('div', { class: 'prochain' }, h('h2', {}, 'Itinéraire terminé'), h('p', {}, `Dernier point : ${lire(l.at(-1), 'nom') || 'sans nom'}`));
  const c = calculs(j).segs[i], u = (k, un) => (/^\d+$/.test(lire(s, k).trim()) ? `${lire(s, k).trim()} ${un}` : lire(s, k));
  const d = (t, v) => v && h('div', {}, h('dt', {}, t), h('dd', {}, v));
  return h('div', { class: 'prochain' }, h('p', {}, `Prochain point, ${i + 1} de ${l.length}`), h('h2', {}, lire(s, 'nom') || 'Point sans nom'),
    h('dl', {}, d('Azimut', lire(s, 'azimut')), d('Distance', u('distance', 'm')), d('Montée', u('dplus', 'm')), d('Descente', u('dmoins', 'm')), d('Estimé', estimeTxt(j, s)), d('Arrivée vers', c.eta !== null && C.fmtHeure(c.eta))),
    lire(s, 'terrain') && h('p', {}, lire(s, 'terrain')),
    direct && fait && lire(fait, 'arrivee') && !lire(fait, 'reparti') && h('button', { class: 'btn', onclick: () => { const t = maintenant(); ecrireChamp(fait, 'reparti', t); toast(`Reparti à ${t}`, () => ecrireChamp(fait, 'reparti', '')); } }, `Repartir de ${lire(fait, 'nom') || 'ce point'}`));
}
const unite = (v, u) => (/^[+\-−]?\d+([.,]\d+)?$/.test(v.trim()) ? `${v.trim()}${u === '°' ? '' : ' '}${u}` : v);
/** À l'écran, une unité ne se sépare pas de son nombre. */
const insecable = t => (typeof t === 'string' ? t.replace(/(\d) (?=(°C|km|m|cm|hPa|kPa|nd|h|min)(?![\p{L}]))/gu, '$1\u00a0').replace(/(\dh?\u00a0h) (?=\d)/g, '$1\u00a0') : t);
/** ecrit : seulement ce qui a été saisi, sans les tendances calculées (pour le PDF). */
function texteMeteo(r, ecrit) {
  const p = lire(r, 'pression'), tend = (x, k) => lire(x, k) || (!ecrit && tendancesAuto(x)[k]?.t) || '';
  return [joindre(lire(r, 'temp') && unite(lire(r, 'temp'), '°C'), tend(r, 'tempTend')), lire(r, 'ciel'), lire(r, 'nuages'), lire(r, 'precip'), joindre(lire(r, 'vent') && `vent ${unite(lire(r, 'vent'), 'km/h')}`, lire(r, 'ventDir')), joindre(pressionTxt(p), tend(r, 'pressionTend')), lire(r, 'texte')].filter(Boolean).join(', ') || 'Relevé vide';
}
const resumeMeteo = r => [M.trouver([lire(r, 'ciel'), lire(r, 'nuages'), lire(r, 'precip')].join(' ; ')).map(M.svg), ' ', insecable(texteMeteo(r))];
function fil(j) {
  const it = [], dj = dateJour(j), cle = (t, d) => { const m = C.parseHeure(t); return m === null ? 1e6 : m + (dj && d && d > dj ? 1440 : 0); };
  const ev = (t, titre, sous, vers, cl) => t && it.push({ k: cle(t), t, titre, sous, vers, cl });
  ev(lire(j, 'lever'), 'Lever', '', `${j.id}-matin`); ev(lire(j, 'depart'), 'Départ', departDe(j, 'nom'), `${j.id}-matin`, 'point');
  const c = calculs(j);
  segments(j).forEach((s, i) => ev(lire(s, 'arrivee'), lire(s, 'nom') || `Point ${i + 1}`, [(lire(s, 'reel') || (c.segs[i].calc !== null && C.fmtDuree(c.segs[i].calc))) && `Temps réel ${lire(s, 'reel') || C.fmtDuree(c.segs[i].calc)}`, estimeTxt(j, s) && `estimé ${estimeTxt(j, s)}`, lire(s, 'reparti') && `reparti à ${lire(s, 'reparti')}`].filter(Boolean).join(', '), s.id, 'point'));
  ev(lire(j, 'dinerDebut'), 'Dîner', [lire(j, 'din_nom'), lire(j, 'dinerFin') && `jusqu’à ${lire(j, 'dinerFin')}`].filter(Boolean).join(', '), `${j.id}-diner`); ev(lire(j, 'arrivee'), 'Arrivée', arrivee(j, 'nom'), `${j.id}-camp`, 'point');
  for (const r of enfants(j.id, 'meteo')) { const d = dateDe(r, j), m = C.parseHeure(lire(r, 'heure')); it.push({ k: cle(lire(r, 'heure'), d), t: lire(r, 'heure'), titre: resumeMeteo(r), sous: `Météo, ${C.periode(lire(r, 'heure'), d, dj).toLowerCase()}${d && d !== dj ? `, ${C.fmtDate(d, true)}` : ''}`, href: `#/meteo/${r.id}` }); }
  for (const r of [...enfants(j.id, 'neige'), ...enfants(j.id, 'essai')]) it.push({ k: cle(lire(r, 'heure'), dateDe(r, j)), t: lire(r, 'heure'), titre: insecable(texteNeige(r)), href: `#/${r.type}/${r.id}` });
  for (const r of ['mer', 'rapide', 'portage'].flatMap(t => enfants(j.id, t))) it.push({ k: cle(lire(r, 'heure'), dateDe(r, j)), t: lire(r, 'heure'), titre: insecable(texteEau(r)), href: `#/${r.type}/${r.id}` });
  for (const r of enfants(j.id, 'note')) it.push({ k: cle(lire(r, 'heure'), dateDe(r, j)), t: lire(r, 'heure'), titre: lire(r, 'texte') || 'Note vide', href: `#/note/${r.id}` });
  if (!it.length) return h('p', { class: 'doux' }, 'Rien de noté encore. Les notes, relevés et points atteints s’affichent ici, dans l’ordre.');
  return h('ol', { class: 'fil' }, it.sort((a, b) => a.k - b.k).map(x => h('li', { class: x.cl }, h('time', {}, C.parseHeure(x.t) !== null ? C.fmtHeure(C.parseHeure(x.t)) : ''), h('a', { class: 'corps', href: x.href || location.hash, onclick: x.href ? null : e => { e.preventDefault(); montrer(x.vers); } }, x.titre, (x.sous || (x.t && C.parseHeure(x.t) === null)) && h('small', {}, [C.parseHeure(x.t) === null && x.t, x.sous].filter(Boolean).join(', '))))));
}
const finFiche = (r, quoi) => h('div', { class: 'pied' }, h('button', { class: 'btn lien', onclick: () => (S.recs.has(r.id) ? effacer(r, quoi, `#/jour/${r.parent}`) : aller(`#/jour/${r.parent}`)) }, 'Supprimer'), h('a', { class: 'btn fort', href: `#/jour/${r.parent}` }, 'Terminé'));
function pageMeteo(r) {
  const j = S.recs.get(r.parent), t = M.TENDANCES, sym = { symboles: M.trouver }, direct = { heure: () => enDirect(j) };
  const auto = k => ({ calc: () => tendancesAuto(r)[k]?.t, source: () => `Calculé depuis le relevé de ${tendancesAuto(r)[k]?.depuis}` });
  // Replié, le bloc montre quand même ce qu'il contient
  const tend = (k, nom) => { const x = lire(r, k) || tendancesAuto(r)[k]?.t; return x && `${nom} ${x}`; };
  const suite = () => ['Nuages, précipitations et tendances', insecable([lire(r, 'nuages'), lire(r, 'precip'), tend('tempTend', 'température'), tend('pressionTend', 'pression'), lire(r, 'texte')].filter(Boolean).join(', ')) || 'Facultatif'];
  return [h('h1', {}, 'Relevé météo'), h('p', { class: 'doux' }, vivant(() => { const d = dateDe(r, j); return `${C.periode(lire(r, 'heure'), d, dateJour(j))}${d ? `, ${C.fmtDate(d)}` : ''}`; }), h('br'), 'Écris ce que tu veux. Les boutons sont des raccourcis. ', h('a', { href: '#/symboles' }, 'Fiche des symboles')),
    h('div', { class: 'grille' }, champ(r, 'heure', 'Heure', direct), champ(r, 'temp', 'Température (°C)'), champ(r, 'ciel', 'Nébulosité', { ...sym, classe: 'large', puces: M.CIEL, disposition: 'ciel' }),
      champ(r, 'vent', 'Force du vent (km/h)', { puces: { 'Échelle de Beaufort': M.BEAUFORT.map(([b, k, d]) => [`Beaufort ${b} (${k} km/h)`, d]) } }), champ(r, 'ventDir', 'Le vent vient de', { puces: M.VENTS.map(x => [x]), disposition: 'vents' }),
      champ(r, 'pression', 'Pression (hPa)', { aide: 'Ramenée au niveau de la mer, pour pouvoir comparer' })),
    repli(`${r.id}-suite`, 'suite', suite, h('div', { class: 'grille' }, champ(r, 'nuages', 'Nuages', { ...sym, classe: 'large', mode: 'ajout', puces: { 'Types de nuages': M.NUAGES.map(([a, b]) => [a, '', b]) } }),
      champ(r, 'precip', 'Précipitations et autres conditions', { ...sym, classe: 'large', mode: 'ajout', puces: { Neige: M.PRECIP.slice(6, 12).map(([a, b]) => [a, '', b]), Pluie: M.PRECIP.slice(0, 6).map(([a, b]) => [a, '', b]), 'Bruine, verglas, averses, grêle': M.PRECIP.slice(12).map(([a, b]) => [a, '', b]), 'Brouillard, orage, poudrerie': M.AUTRES.map(([a, b]) => [a, '', b]) } }),
      champ(r, 'tempTend', 'Tendance de la température', { puces: t, ...auto('tempTend') }), champ(r, 'pressionTend', 'Tendance de la pression', { puces: t, ...auto('pressionTend') }),
      champ(r, 'texte', 'Remarque', { long: true, classe: 'large' }), champ(r, 'date', 'Date réelle du relevé', { date: true, calc: () => { const d = dateDe(r, j); return d ? d.split('-').reverse().join('/') : null; }, source: 'Selon la journée et l’heure' }))), finFiche(r, 'Relevé')];
}
// ---------- Sur l'eau
const limitesTxt = j => [reglage(j, 'limiteVent') && `vent ${unite(reglage(j, 'limiteVent'), 'km/h')}`, reglage(j, 'limiteVagues') && `vagues ${unite(reglage(j, 'limiteVagues'), 'm')}`].filter(Boolean).join(', ');
const limites = j => estEau(j) && (voirMer(j) || voirRiviere(j)) && limitesTxt(j) && h('p', { class: 'demi' }, `Limites du groupe : ${limitesTxt(j)}`);
function lireMarees(j) { try { const m = JSON.parse(lire(j, '_marees')); return Array.isArray(m.l) ? m : null; } catch { return null; } }
/** Marées téléchargées pour cette journée, avec l'avis exigé par la licence du Service hydrographique du Canada. */
function blocMarees(j) {
  const m = lireMarees(j), d = dateJour(j); if (!m || !d || retiree(j, 'mer')) return null;
  const t = Eau.nommer(m.l), jour = t.filter(x => C.iso(new Date(x.ms)) === d), hr = ms => { const x = new Date(ms); return C.fmtHeure(x.getHours() * 60 + x.getMinutes()); }, suiv = d === auj() && t.find(x => x.ms > Date.now()), prelim = m.l.some(x => !x[2]);
  if (!jour.length) return h('div', { class: 'avis' }, h('p', {}, 'Les marées téléchargées ne couvrent plus cette date. Télécharge-les de nouveau.'));
  return h('div', { class: 'marees' }, h('h3', {}, `Marées, ${m.nom}`), h('ul', {}, jour.map(x => h('li', { class: suiv && x.ms === suiv.ms ? 'suiv' : null }, h('b', {}, x.type === 'PM' ? 'Pleine mer' : x.type === 'BM' ? 'Basse mer' : 'Étale'), h('span', {}, hr(x.ms)), h('span', {}, `${C.fmtNum(x.v, 1)} m`)))),
    suiv && h('p', {}, `La mer ${suiv.type === 'PM' ? 'monte' : 'descend'} jusqu’à ${hr(suiv.ms)}.`),
    h('p', { class: 'doux' }, `Ne pas utiliser pour la navigation. Prédictions${prelim ? ' préliminaires' : ''}, sans l’effet du vent ni de la pression. Données du Service hydrographique du Canada, droits à la Couronne, produit non approuvé par le SHC. Préparé par ${stock.get('nom_marees') || 'l’utilisateur'}, pour usage personnel : ne pas transmettre.`));
}
async function fenetreMarees(j) {
  const s = sortieDe(j), corps = h('div', { style: 'display:grid;gap:14px' }), dlg = h('dialog', { class: 'heure', 'aria-label': 'Télécharger les marées' }, h('h2', {}, 'Télécharger les marées'), corps), fermer = () => h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Annuler');
  dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg);
  const echec = e => corps.replaceChildren(h('p', {}, h('b', {}, `Les marées n’ont pas pu être téléchargées : ${e.message}.`)), h('p', {}, 'Consulte les tables officielles et écris les heures dans « Marées ».'), h('a', { class: 'btn', href: Eau.TABLES, target: '_blank', rel: 'noopener' }, 'Tables officielles'), fermer());
  const choisir = async () => {
    corps.replaceChildren(h('p', {}, 'Chargement des stations…'), fermer()); let l; try { l = await Eau.chargerStations(); } catch (e) { return echec(e); }
    const pos = positionJour(j)?.pos, js = joursDe(s).filter(dateJour); let tous = js.length > 1; const liste = h('div', { class: 'puces colonne' }), q = h('input', { type: 'text', placeholder: 'Nom de la station', 'aria-label': 'Chercher une station', oninput: () => montrerL() });
    const montrerL = () => { const r = Eau.chercher(l, q.value, pos); liste.replaceChildren(...(r.length ? r.map(x => h('button', { type: 'button', class: 'puce', onclick: () => prendre(x, tous ? js : [j]) }, h('span', {}, x.nom, x.km !== null && h('small', {}, ` à ${Math.round(x.km)} km`)))) : [h('p', { class: 'doux' }, 'Aucune station de ce nom.')])); };
    const portee = h('div', { class: 'puces' }), dessinP = () => portee.replaceChildren(...[[true, `Les ${js.length} jours de la sortie`], [false, 'Cette journée']].map(([v, t]) => h('button', { type: 'button', class: 'puce', 'aria-pressed': String(tous === v), onclick: () => { tous = v; dessinP(); } }, t))); dessinP(); montrerL();
    corps.replaceChildren(...[js.length > 1 && portee, h('div', { class: 'champ' }, h('label', {}, 'Station'), q), liste, h('p', { class: 'doux' }, pos ? 'Les plus proches d’abord. Choisis celle qui a le même régime de marée que ton secteur, pas seulement la plus proche.' : 'Cherche par nom : la position de la sortie n’est pas connue.'), fermer()].filter(Boolean));
  };
  const prendre = async (x, js) => {
    corps.replaceChildren(h('p', {}, `Téléchargement pour ${x.nom}…`), fermer()); const d = js.map(dateJour).sort(), midi = (iso, n) => { const [a, m, k] = iso.split('-').map(Number); return new Date(a, m - 1, k + n, n ? 14 : -14); };
    try {
      const l = await Eau.telecharger(x.id, midi(d[0], 0), midi(d.at(-1), 1)); if (!l.length) throw new Error('aucune prédiction pour ces dates');
      for (const k of js) { const a = +midi(dateJour(k), 0), b = +midi(dateJour(k), 1); ecrireChamp(k, '_marees', JSON.stringify({ nom: x.nom, code: x.code, quand: auj(), l: l.filter(y => y[0] >= a && y[0] <= b) })); }
      if (!dlg.open) return; dlg.close(); page(); toast(`Marées de ${x.nom} enregistrées pour ${js.length} jour${js.length > 1 ? 's' : ''}. Disponibles hors ligne.`);
    } catch (e) { echec(e); }
  };
  if (stock.get('licence_marees') === '1') choisir(); else {
    const nom = h('input', { type: 'text', 'aria-label': 'Ton nom', value: stock.get('nom_marees') || enTete(j, 'responsable') });
    corps.replaceChildren(h('p', {}, 'Ces données viennent du Service hydrographique du Canada. Sa licence demande notamment de ne pas les utiliser pour la navigation ni à des fins commerciales, et de ne pas les transmettre à d’autres. C’est à toi de la lire et de l’accepter.'), h('a', { class: 'btn', href: Eau.LICENCE, target: '_blank', rel: 'noopener' }, 'Lire la licence'),
      h('div', { class: 'champ' }, h('label', {}, 'Ton nom, demandé par l’avis de la licence'), nom), h('div', { class: 'fin' }, fermer(), h('button', { type: 'button', class: 'btn fort', onclick: () => { if (!nom.value.trim()) return nom.focus(); stock.set('nom_marees', nom.value.trim()); stock.set('licence_marees', '1'); choisir(); } }, 'J’ai lu et j’accepte')));
  }
  dlg.showModal();
}
const RIV = ['debit', 'debitSource', 'niveau', 'penteRiviere', 'glace'];
const CH = { rando: ['sentiers', 'pente', 'etatSentier', 'autres'], neige: ['avBulletin', 'dangerAlpin', 'dangerLimite', 'dangerForet', 'avProblemes', 'avTerrain', 'demiTour', 'skie', 'evite'], mer: ['planEau', 'marees', 'courants', 'surf', 'bouees', '_marees'] };
const aDonnees = (j, champs, types) => champs.some(k => lire(j, k)) || types.some(t => enfants(j.id, t).length);
const voirMer = j => !retiree(j, 'mer') && (estMer(j) || aDonnees(j, CH.mer, ['mer'])), voirRiviere = j => !retiree(j, 'riviere') && (estRiviere(j) || aDonnees(j, RIV, ['rapide', 'portage']));
const voirNeige = j => !retiree(j, 'neige') && (estNeige(j) || aDonnees(j, CH.neige, ['neige', 'essai']));
/** Randonnée : si l'activité la nomme (pas « ski de randonnée »), si elle contient des données, ou si aucune autre section ne s'applique. */
const estRando = j => /rando|marche|trek|pédestre|sentier/i.test(enTete(j, 'activite').replace(/ski[^,;/+&]*/gi, '')) || ajoutee(j, 'rando');
const voirRando = j => !retiree(j, 'rando') && (estRando(j) || aDonnees(j, CH.rando, []) || !(estNeige(j) || estEau(j)));
/** Retirer cache la section, sans effacer : la rajouter ramène tout. */
function boutonRetirer(j, k, nom, plein) {
  return h('div', {}, h('button', { class: 'btn lien', onclick: () => {
    if (plein() && !confirm(`« ${nom} » contient des données. Elles seront gardées, mais cachées ici et absentes du PDF, jusqu’à ce que tu rajoutes la section. Retirer ?`)) return;
    const avant = lire(j, '_sections'); reglerSection(j, k, `-${k}`); page(); toast(`Section retirée : ${nom}`, () => { ecrireChamp(j, '_sections', avant); page(); });
  } }, 'Retirer cette section'));
}
const COMMUNS = ['embarcations', 'miseEau', 'sortieEau', 'eauTemp', 'vetements', 'echappatoires', 'limiteVent', 'limiteVagues'];
const pleinDe = { rando: j => aDonnees(j, CH.rando, []), neige: j => aDonnees(j, CH.neige, ['neige', 'essai']), mer: j => aDonnees(j, voirRiviere(j) ? CH.mer : [...CH.mer, ...COMMUNS], ['mer']), riviere: j => aDonnees(j, voirMer(j) ? RIV : [...RIV, ...COMMUNS], ['rapide', 'portage']) };
/** Boutons pour les sections que l'activité écrite n'a pas ouvertes. */
function autresSections(j) {
  const l = [['rando', 'Randonnée', voirRando], ['neige', 'Ski et neige', voirNeige], ['mer', 'Mer', voirMer], ['riviere', 'Rivière et lac', voirRiviere]].filter(([, , v]) => !v(j));
  return l.length > 0 && h('div', {}, h('p', { class: 'doux' }, 'Ajouter une section'), h('div', { class: 'rang' }, l.map(([k, n]) => h('button', { class: 'btn petit', onclick: () => { reglerSection(j, k, k); page(); montrer(`${j.id}-${k}`); } }, n))));
}
function vivantSections(j, ouverte, heure) {
  const listes = (types, vide) => vivant(() => { const l = types.flatMap(t => enfants(j.id, t)).sort((a, b) => (C.parseHeure(lire(a, 'heure')) ?? 1e4) - (C.parseHeure(lire(b, 'heure')) ?? 1e4)); return l.length ? h('ul', { class: 'liste' }, l.map(r => h('li', {}, h('a', { class: 'ligne', href: `#/${r.type}/${r.id}` }, insecable(joindre(lire(r, 'heure'), texteEau(r))))))) : h('p', { class: 'doux' }, vide); });
  const hier = k => ({ calc: () => repris(k)(j), source: 'Repris du jour précédent' });
  const depart = () => [champ(j, 'embarcations', 'Embarcations', { ex: '3 canots, 1 kayak', ...hier('embarcations') }), champ(j, 'miseEau', 'Mise à l’eau'), champ(j, 'sortieEau', 'Sortie de l’eau'), champ(j, 'eauTemp', 'Température de l’eau (°C)')];
  const securite = () => [h('h3', {}, 'Sécurité'), h('div', { class: 'grille' }, champ(j, 'limiteVent', 'Vent maximum du groupe (km/h)', hier('limiteVent')), champ(j, 'limiteVagues', 'Vagues maximum du groupe (m)', { ...hier('limiteVagues'), aide: 'Les limites restent affichées en haut de la journée.' }), champ(j, 'vetements', 'Vêtements pour l’eau', { ex: 'Combinaison étanche, isothermique', ...hier('vetements') }), champ(j, 'echappatoires', 'Échappatoires sur le trajet', { long: true, classe: 'large', ex: 'Plages, routes, chalets, réseau cellulaire' }))];
  const mer = voirMer(j), riv = voirRiviere(j);
  return [mer && section(`${j.id}-mer`, 'Mer', ouverte, h('div', { class: 'grille' }, depart(), champ(j, 'planEau', 'Type de plan d’eau', { ex: 'Baie, côte exposée, estuaire' }), champ(j, 'courants', 'Courants prévus', { ex: 'Force, direction, heure des étales' }), champ(j, 'surf', 'Prévisions de surf ou de houle'), champ(j, 'bouees', 'Bouées et aides à la navigation'),
      champ(j, 'marees', 'Marées (heures et hauteurs)', { long: true, classe: 'large', ex: 'PM 7 h 28, 1,6 m ; BM 13 h 42, 0,5 m' }), champ(j, 'lune', 'Phase de la lune', { calc: () => (dateJour(j) ? Eau.lune(dateJour(j)) : null) })),
      h('div', {}, h('button', { class: 'btn', onclick: () => fenetreMarees(j) }, lireMarees(j) ? 'Télécharger de nouveau les marées' : 'Télécharger les marées')), !dateJour(j) && h('p', { class: 'doux' }, 'Il faut d’abord une date claire.'),
      h('h3', {}, 'En route'), listes(['mer'], 'Aucune observation pour l’instant.'), h('div', {}, h('button', { class: 'btn', onclick: () => nouveau('mer', j) }, 'Observation en mer')), securite(), boutonRetirer(j, 'mer', 'Mer', () => pleinDe.mer(j))),
    riv && section(`${j.id}-riviere`, 'Rivière et lac', ouverte, h('div', { class: 'grille' }, !mer && depart(), champ(j, 'debit', 'Débit (m³/s)'), champ(j, 'debitSource', 'Station et heure du relevé'), champ(j, 'niveau', 'Niveau de l’eau', { ex: 'Bas, moyen, haut, en crue' }), champ(j, 'penteRiviere', 'Pente de la rivière (m/km)'), champ(j, 'glace', 'Épaisseur de la glace (cm)')),
      h('h3', {}, 'En route'), listes(['rapide', 'portage'], 'Aucun rapide ni portage pour l’instant.'), h('div', { class: 'rang' }, h('button', { class: 'btn', onclick: () => nouveau('rapide', j) }, 'Rapide'), h('button', { class: 'btn', onclick: () => nouveau('portage', j) }, 'Portage')), !mer && securite(), h('p', { class: 'doux' }, 'L’app note tes rapides. Elle ne dit jamais si un passage est faisable.'), boutonRetirer(j, 'riviere', 'Rivière et lac', () => pleinDe.riviere(j)))];
}
function texteEau(r) {
  const c = (k, avant, u = '') => lire(r, k) && `${avant}${u ? unite(lire(r, k), u) : lire(r, k)}`, l = {
    mer: () => [c('endroit', ''), c('etatMer', 'mer '), c('vagues', 'vagues ', 'm'), c('houle', 'houle '), c('visibilite', 'visibilité '), joindre(c('courantForce', 'courant ', 'nd'), c('courantDir', 'vers ')), c('eauTemp', 'eau ', '°C'), c('texte', '')],
    rapide: () => [c('nom', ''), c('classe', 'classe '), c('longueur', '', 'm'), c('action', ''), c('ligne', 'ligne : '), c('texte', '')],
    portage: () => [c('nom', ''), c('longueur', '', 'm'), c('qualite', ''), c('trajets', 'trajets : '), c('texte', '')] }[r.type]();
  return `${{ mer: 'Mer', rapide: 'Rapide', portage: 'Portage' }[r.type]} : ${l.filter(Boolean).join(', ') || 'vide'}`;
}
const teteFiche = (r, t) => { const j = S.recs.get(r.parent); return [h('h1', {}, t), champ(r, 'heure', 'Heure', { heure: () => enDirect(j) })]; };
const pageMer = r => { const [t, hr] = teteFiche(r, 'Observation en mer'); return [t, h('div', { class: 'grille' }, hr, champ(r, 'endroit', 'Endroit'), champ(r, 'coord', 'Coordonnées', { position: true }),
  champ(r, 'etatMer', 'État de la mer', { classe: 'large', puces: { 'Échelle de l’état de la mer': Eau.ETAT_MER } }), champ(r, 'vagues', 'Hauteur des vagues (m)'), champ(r, 'houle', 'Houle', { ex: '1 m, 9 s, du NE' }), champ(r, 'visibilite', 'Visibilité', { puces: ['Bonne', 'Moyenne', 'Mauvaise', 'Brouillard'].map(x => [x]) }),
  champ(r, 'courantForce', 'Force du courant (nœuds)'), champ(r, 'courantDir', 'Le courant porte vers', { puces: M.VENTS.map(x => [x]) }), champ(r, 'eauTemp', 'Température de l’eau (°C)'), champ(r, 'texte', 'Remarque', { long: true, classe: 'large' })), finFiche(r, 'Observation')]; };
const pageRapide = r => { const [t, hr] = teteFiche(r, 'Rapide'); return [t, h('div', { class: 'grille' }, champ(r, 'nom', 'Nom ou repère'), hr, champ(r, 'classe', 'Classe', { ex: 'II+', puces: Eau.CLASSES.map(([x]) => [x]) }), champ(r, 'longueur', 'Longueur (m)'),
  champ(r, 'action', 'Ce qu’on a fait', { classe: 'large', mode: 'ajout', puces: ['Reconnu', 'Descendu', 'Cordelle', 'Portagé'].map(x => [x]) }), champ(r, 'ligne', 'Ligne et dangers', { long: true, classe: 'large', ex: 'Entrée à droite, seuil au milieu, contre-courant à gauche' }), champ(r, 'coord', 'Coordonnées', { position: true }), champ(r, 'texte', 'Remarque', { long: true, classe: 'large' })), finFiche(r, 'Rapide')]; };
const pagePortage = r => { const [t, hr] = teteFiche(r, 'Portage'); return [t, h('div', { class: 'grille' }, champ(r, 'nom', 'Nom ou repère'), hr, champ(r, 'longueur', 'Longueur (m)'), champ(r, 'qualite', 'Qualité du sentier', { classe: 'large', mode: 'ajout', puces: ['Facile', 'Boueux', 'Abrupt', 'Arbres tombés', 'Difficile à trouver'].map(x => [x]) }),
  champ(r, 'trajets', 'Nombre de trajets', { puces: [['1'], ['3']] }), champ(r, 'coord', 'Coordonnées du début', { position: true }), champ(r, 'coordFin', 'Coordonnées de la fin', { position: true }), champ(r, 'texte', 'Remarque', { long: true, classe: 'large' })), finFiche(r, 'Portage')]; };
const DANGER = [['1 Faible'], ['2 Modéré'], ['3 Considérable'], ['4 Élevé'], ['5 Extrême'], ['Aucune cote']];
const PROBLEMES = ['Plaque de tempête', 'Plaque à vent', 'Plaque persistante', 'Plaque profonde et persistante', 'Plaque de neige mouillée', 'Neige sèche sans cohésion', 'Neige mouillée sans cohésion', 'Corniche'];
function sectionNeige(j, ouverte, heure) {
  const liste = () => [...enfants(j.id, 'neige'), ...enfants(j.id, 'essai')].sort((a, b) => (C.parseHeure(lire(a, 'heure')) ?? 1e4) - (C.parseHeure(lire(b, 'heure')) ?? 1e4));
  return section(`${j.id}-neige`, 'Ski et neige', ouverte, h('h3', {}, 'Avant de partir'), h('div', { class: 'grille' },
    champ(j, 'avBulletin', 'Bulletin d’avalanche', { classe: 'large', ex: 'Source, date et heure de publication' }), champ(j, 'dangerAlpin', 'Danger, zone alpine', { puces: DANGER }), champ(j, 'dangerLimite', 'Danger, limite forestière', { puces: DANGER }), champ(j, 'dangerForet', 'Danger, sous la limite', { puces: DANGER }),
    champ(j, 'avProblemes', 'Problèmes d’avalanche', { classe: 'large', mode: 'ajout', puces: { 'Types de problèmes': PROBLEMES.map(x => [x]) } }), champ(j, 'avTerrain', 'Terrain prévu', { long: true, classe: 'large' }), champ(j, 'demiTour', 'Heure de demi-tour', { heure: () => false, aide: 'Affichée en haut de la journée.' })),
  h('h3', {}, 'En route'), vivant(() => { const l = liste(); return l.length ? h('ul', { class: 'liste' }, l.map(r => h('li', {}, h('a', { class: 'ligne', href: `#/${r.type}/${r.id}` }, insecable(joindre(lire(r, 'heure'), texteNeige(r))))))) : h('p', { class: 'doux' }, 'Aucune observation pour l’instant.'); }),
  h('div', { class: 'rang' }, h('button', { class: 'btn', onclick: () => nouveau('neige', j) }, 'Observation de neige'), h('button', { class: 'btn', onclick: () => nouveau('essai', j) }, 'Test du manteau')),
  h('h3', {}, 'Au retour'), h('div', { class: 'grille' }, champ(j, 'skie', 'Ce qu’on a skié', { long: true }), champ(j, 'evite', 'Ce qu’on a évité, et pourquoi', { long: true })), h('p', { class: 'doux' }, 'L’app note tes observations. Elle ne juge jamais si une pente est stable.'), boutonRetirer(j, 'neige', 'Ski et neige', () => pleinDe.neige(j)));
}
function texteNeige(r) {
  const c = (k, avant, u = '') => lire(r, k) && `${avant}${u ? unite(lire(r, k), u) : lire(r, k)}`;
  const l = r.type === 'essai' ? [c('genre', ''), c('resultat', ''), c('profondeur', 'à ', 'cm'), c('couche', ''), c('endroit', ''), c('exposition', 'exposition '), c('texte', '')]
    : [c('endroit', ''), c('altitude', 'altitude ', 'm'), c('exposition', 'exposition '), c('pente', 'pente ', '°'), c('fraiche', 'neige fraîche ', 'cm'), c('totale', 'épaisseur totale ', 'cm'), c('penetration', 'pénétration du ski ', 'cm'), c('transport', 'transport par le vent : '), c('signes', 'signes : '), c('texte', '')];
  return `${r.type === 'essai' ? 'Test' : 'Neige'} : ${l.filter(Boolean).join(', ') || 'vide'}`;
}
function pageNeige(r) {
  const j = S.recs.get(r.parent), expo = { puces: M.VENTS.map(x => [x]) }, H = { heure: () => enDirect(j) };
  return [h('h1', {}, 'Observation de neige'), h('div', { class: 'grille' }, champ(r, 'heure', 'Heure', H), champ(r, 'endroit', 'Endroit'), champ(r, 'coord', 'Coordonnées', { position: true }), champ(r, 'altitude', 'Altitude (m)'),
    champ(r, 'signes', 'Signes d’instabilité', { classe: 'large', mode: 'ajout', puces: ['Avalanche récente', 'Whoumf', 'Fissures', 'Aucun signe observé'].map(x => [x]) }), champ(r, 'fraiche', 'Neige fraîche (cm)'), champ(r, 'totale', 'Épaisseur totale (cm)'), champ(r, 'penetration', 'Pénétration du ski (cm)'),
    champ(r, 'transport', 'Transport de neige par le vent', { puces: ['Aucun', 'Léger', 'Modéré', 'Intense'].map(x => [x]) }), champ(r, 'exposition', 'Exposition de la pente', expo), champ(r, 'pente', 'Inclinaison (°)'), champ(r, 'texte', 'Remarque', { long: true, classe: 'large' })), finFiche(r, 'Observation')];
}
function pageEssai(r) {
  const j = S.recs.get(r.parent);
  return [h('h1', {}, 'Test du manteau neigeux'), h('div', { class: 'grille' }, champ(r, 'heure', 'Heure', { heure: () => enDirect(j) }), champ(r, 'genre', 'Test', { classe: 'large', puces: [['CT', 'test de compression'], ['ECT', 'test de colonne étendue']] }),
    champ(r, 'resultat', 'Résultat', { classe: 'large', ex: 'CTM 15, SP', puces: { 'Codes du test de compression': [['CTV', 'cède en isolant la colonne'], ['CTE', '1 à 10 coups, du poignet'], ['CTM', '11 à 20 coups, du coude'], ['CTH', '21 à 30 coups, de l’épaule'], ['CTN', 'aucune rupture']] } }),
    champ(r, 'profondeur', 'Profondeur de la rupture (cm)'), champ(r, 'couche', 'Couche fragile'), champ(r, 'endroit', 'Endroit'), champ(r, 'coord', 'Coordonnées', { position: true }), champ(r, 'exposition', 'Exposition de la pente', { puces: M.VENTS.map(x => [x]) }), champ(r, 'texte', 'Remarque', { long: true, classe: 'large' })), finFiche(r, 'Test')];
}
function pageSymboles() {
  const t = (titre, l) => [h('h2', {}, titre), h('ul', { class: 'fiche' }, l.map(([n, a, s]) => h('li', {}, M.svg(s ?? a), h('span', {}, n, s && h('small', { class: 'doux' }, ` ${a}`)))))], tab = (titre, l) => [h('h2', {}, titre), h('table', {}, l.map(x => h('tr', {}, h('th', {}, x[0]), x.slice(1).map(y => h('td', {}, y)))))];
  return [h('h1', {}, 'Fiche des symboles'), h('p', { class: 'doux' }, 'Symboles météorologiques internationaux (OMM).'), t('Nébulosité', M.CIEL), t('Nuages bas et à grand développement', M.NUAGES.slice(0, 5)), t('Nuages moyens', M.NUAGES.slice(5, 9)), t('Nuages élevés', M.NUAGES.slice(9)), t('Pluie', M.PRECIP.slice(0, 6)), t('Neige', M.PRECIP.slice(6, 12)), t('Bruine', M.PRECIP.slice(12, 18)), t('Autres précipitations', M.PRECIP.slice(18)), t('Autres conditions', M.AUTRES),
    tab('Tendances sur 3 heures', [['Flèche', 'Température', 'Pression'], ['↑ ou ↓', 'plus de 5 °C', 'plus de 6 hPa'], ['↗ ou ↘', '1 à 5 °C', '1 à 6 hPa'], ['→', 'moins de 1 °C', 'moins de 1 hPa']]), tab('Échelle de Beaufort', M.BEAUFORT.map(([b, k, d]) => [b, `${k} km/h`, d])), tab('État de la mer', Eau.ETAT_MER.map(([n, x], i) => [String(i), n, x])), tab('Classes de rapides', Eau.CLASSES), tab('Zones AEQ', M.AEQ)];
}
const SUJETS = ['Danger', 'Presqu’accident', 'Accident', 'Santé', 'Médicament', 'Équipement', 'Faune et flore', 'Suivi'];
function pageNote(r) {
  const j = S.recs.get(r.parent), c = champ(r, 'texte', 'Note', { long: true }), z = c.querySelector('textarea');
  return [h('h1', {}, 'Note'), c, h('div', { class: 'puces', role: 'group', 'aria-label': 'Sujet, facultatif' }, SUJETS.map(s => h('button', { class: 'puce', type: 'button', onclick: () => {
    const re = new RegExp(`^(?:${SUJETS.join('|')}) : `), t = lire(r, 'texte'), deja = t.startsWith(`${s} : `); ecrireChamp(r, 'texte', (deja ? '' : `${s} : `) + t.replace(re, '')); z.value = lire(r, 'texte'); z.focus(); } }, s))),
  h('p', { class: 'doux' }, 'Pour les personnes : initiales ou prénoms seulement.'), h('div', { class: 'grille' }, champ(r, 'heure', 'Heure', { heure: () => enDirect(j) })), finFiche(r, 'Note')];
}
const NOMS = { nom: 'Nom', texte: 'Texte', planif: 'Risques anticipés', retro: 'Risques rencontrés', commentaires: 'Commentaires', signes: 'Signes d’instabilité', resultat: 'Résultat', skie: 'Skié', evite: 'Évité', avTerrain: 'Terrain prévu', groupe: 'Groupe', arrivee: 'Arrivée', depart: 'Départ', distance: 'Distance', terrain: 'Terrain', coord: 'Coordonnées', heure: 'Heure', temp: 'Température', reel: 'Temps réel', estime: 'Temps estimé' }, TYPES = { sortie: 'Sortie', jour: 'Journée', segment: 'Segment', meteo: 'Relevé météo', note: 'Note', neige: 'Observation de neige', essai: 'Test du manteau', mer: 'Observation en mer', rapide: 'Rapide', portage: 'Portage' };
function reglages() {
  const etat = h('div', {}, 'Vérification…'); verifier(etat);
  const fichier = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = fichier.files[0]; if (!f) return; try { const b = S.importer(await f.text()); page(); toast(`Import réussi : ${b.neuf} fiche(s) ajoutée(s), ${b.maj} champ(s) mis à jour, ${b.versions} autre(s) version(s) gardée(s).`); } catch (e) { toast(e.message); } fichier.value = ''; } });
  const supp = [...S.recs.values()].filter(S.estSupprime), hist = [...S.recs.values()].flatMap(r => r.h.map(x => ({ r, x }))).sort((a, b) => b.x.t - a.x.t);
  return [h('h1', {}, 'Sauvegarde et réglages'), sectionSync(), h('h2', {}, 'Sauvegarde'), blocSauvegarde(),
    h('p', { class: 'doux' }, 'Le fichier contient toutes tes sorties. Fais-en un chaque soir. Il reste sur le téléphone, donc il ne protège pas contre la perte de l’appareil : copie-le ailleurs dès que tu as du réseau.'),
    h('div', {}, fichier, h('button', { class: 'btn', onclick: () => fichier.click() }, 'Importer une sauvegarde')), h('p', { class: 'doux' }, 'L’import s’ajoute à ce qui est déjà ici. Pour chaque champ, la saisie la plus récente gagne et l’autre reste dans les versions gardées.'),
    h('h2', {}, 'Cet appareil'), etat, h('div', {}, h('a', { class: 'btn', href: '#/symboles' }, 'Fiche des symboles')), h('h2', {}, 'Affichage'), h('div', { class: 'puces' }, [['', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([v, t]) => h('button', { class: 'puce', 'aria-pressed': String((stock.get('theme') || '') === v), onclick: () => { stock.set('theme', v); theme(); page(); } }, t))),
    supp.length > 0 && [h('h2', {}, 'Corbeille'), h('ul', { class: 'liste' }, supp.map(r => h('li', { class: 'rang', style: 'padding:10px 0' }, h('span', { style: 'flex:1;min-width:0' }, `${TYPES[r.type]} : ${lire(r, 'nom') || lire(r, 'texte').slice(0, 80) || lire(r, 'heure') || 'sans nom'}`), h('button', { class: 'btn petit', onclick: () => { S.restaurer(r); page(); toast('Restauré.'); } }, 'Restaurer'))))],
    hist.length > 0 && [h('h2', {}, 'Versions gardées'), h('ul', { class: 'liste' }, hist.slice(0, 100).map(({ r, x }) => h('li', { class: 'rang', style: 'padding:10px 0' }, h('span', { style: 'flex:1;min-width:0' }, `${TYPES[r.type]}, ${NOMS[x.k] || x.k} : ${x.v}`, h('small', { class: 'doux', style: 'display:block' }, `Actuel : ${lire(r, x.k) || 'vide'}`)), lire(r, x.k) !== x.v && h('button', { class: 'btn petit', onclick: () => { const av = lire(r, x.k); if (av) r.h.push({ k: x.k, v: av, t: r.t[x.k] || 0 }); ecrireChamp(r, x.k, x.v); page(); } }, 'Reprendre'))))]];
}
async function verifier(e) {
  let hors = false, protege = false; try { hors = !!(await caches.match(new URL('js/app.js', document.baseURI), { ignoreSearch: true })) && !!navigator.serviceWorker?.controller; } catch {} try { protege = await navigator.storage.persisted(); } catch {}
  e.replaceChildren(h('table', {}, h('tr', {}, h('th', {}, 'Prêt hors ligne'), h('td', {}, hors ? 'Oui' : 'Pas encore. Recharge la page une fois avec du réseau.')), h('tr', {}, h('th', {}, 'Stockage protégé'), h('td', {}, protege ? 'Oui, Android ne le videra pas pour faire de la place' : ['Non. Installe l’app sur l’écran d’accueil, puis ', h('button', { class: 'btn petit', onclick: async () => { const ok = await navigator.storage?.persist?.(); verifier(e); toast(ok ? 'Stockage protégé.' : 'Refusé par le navigateur pour l’instant.'); } }, 'demande la protection')]))));
}

// ---------- Navigation
let installer = null, derniere = '', avant = '';
function page() {
  const [, p, id] = location.hash.split('/'), r = id && trouver(id), y = scrollY, meme = derniere === location.hash; if (!meme) avant = derniere; derniere = location.hash;
  const pj = r && !S.estSupprime(r) && { sortie: pageSortie, jour: pageJour, meteo: pageMeteo, note: pageNote, neige: pageNeige, essai: pageEssai, mer: pageMer, rapide: pageRapide, portage: pagePortage }[p], ok = pj && r.type === p && (p === 'sortie' || (S.recs.has(r.parent) && !S.estSupprime(S.recs.get(r.parent))));
  viderVivants(); main.className = ok && p === 'jour' ? 'jour' : '';
  main.replaceChildren(...[ok ? pj(r) : p === 'reglages' ? reglages() : p === 'symboles' ? pageSymboles() : accueil()].flat(9).filter(Boolean));
  // « Accueil » mène toujours à la liste des sorties ; à côté, la page parente quand il y en a une.
  const ret = $('#retour'); $('#accueil').hidden = !ok && p !== 'reglages' && p !== 'symboles'; ret.hidden = !(ok && p !== 'sortie') && !(p === 'symboles' && avant.length > 2);
  if (p === 'symboles') { ret.href = avant || '#/'; ret.textContent = 'Retour'; } else if (ok) { ret.href = `#/${p === 'jour' ? 'sortie' : 'jour'}/${r.parent}`; ret.textContent = p === 'jour' ? 'Sortie' : 'Journée'; }
  const b = $('.barre'); b.hidden = !(ok && p === 'jour');
  if (!b.hidden) {
    const direct = enDirect(r), types = [['note', 'Note'], ['meteo', 'Météo'], ...(estNeige(r) && voirNeige(r) ? [['neige', 'Neige']] : []), ...(estMer(r) && voirMer(r) ? [['mer', 'Mer']] : []), ...(estRiviere(r) && voirRiviere(r) ? [...(estLacSeul(r) ? [] : [['rapide', 'Rapide']]), ['portage', 'Portage']] : [])], deux = types.length > 3;
    b.style.setProperty('--colonnes', `repeat(${types.length},1fr)${direct && !deux ? ' 1.7fr' : ''}`); b.classList.toggle('serre', types.length > 2 && (direct || deux)); b.classList.toggle('etages', direct && deux); b.classList.toggle('pair', types.length % 2 === 0);
    b.replaceChildren(...types.map(([t, n]) => h('button', { class: 'btn', onclick: () => nouveau(t, r) }, n)), ...(direct ? [vivant(() => {
      const s = prochain(r), parti = lire(r, 'depart'); return h('button', { class: 'btn fort', onclick: () => pointAtteint(r) }, parti ? 'Arrivé au point' : 'Départ', h('small', {}, parti ? (s ? lire(s, 'nom') || 'Point sans nom' : 'Nouveau point') : departDe(r, 'nom'))); })] : []));
  }
  ajusterBarre(); scrollTo(0, meme ? y : 0); if (ok && p === 'note' && !lire(r, 'texte')) main.querySelector('textarea').focus();
}
/** Texte agrandi : la barre passe sur deux rangs dès qu'un nom ne tient plus. Sa hauteur réserve la place au bas de la page. */
function ajusterBarre() {
  const b = $('.barre'), pied = $('main .pied'); b.classList.remove('deborde');
  if (!b.hidden && b.offsetWidth) b.classList.toggle('deborde', [...b.querySelectorAll('.btn')].some(x => [...x.childNodes].some(n => { const r = document.createRange(); r.selectNodeContents(n); return n.nodeName !== 'SMALL' && r.getBoundingClientRect().width > x.clientWidth; })));
  const e = pied || b, fixe = !e.hidden && getComputedStyle(e).position === 'fixed'; document.documentElement.style.setProperty('--bas', `${fixe ? e.offsetHeight : 0}px`);
}
addEventListener('resize', ajusterBarre); document.fonts?.ready.then(ajusterBarre);
function theme() { const t = stock.get('theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'sombre' : 'clair'); document.documentElement.dataset.theme = t; $('meta[name=theme-color]').content = t === 'sombre' ? '#22543b' : '#1d4a33'; }
theme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);
addEventListener('hashchange', () => { if (location.hash !== derniere) page(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; if (main.childElementCount && !location.hash.split('/')[1]) page(); });
// Au retour dans l'app après minuit ou le matin, « aujourd'hui » a changé
setInterval(() => { if (!document.hidden) actualiser(); }, 60000);
let jourVu = auj(); let cacheDepuis = 0; document.addEventListener('visibilitychange', () => {
  // Retour après un moment : les sections ouvertes suivent ce qui a été noté depuis
  if (document.hidden) cacheDepuis = Date.now(); else if (Date.now() - cacheDepuis > 600000 && libre() && !$('dialog[open]') && main.childElementCount) page();
  if (!document.hidden && jourVu !== auj()) { jourVu = auj(); if (!document.activeElement?.matches('input,textarea')) page(); } });
S.surEtat((e, err) => { $('.etat').textContent = e === 'ok' ? 'Enregistré' : e === 'cours' ? 'Enregistrement' : 'Non enregistré'; const a = $('.alerte'); a.hidden = e !== 'erreur' && !(e === 'cours' && !a.hidden); if (e === 'erreur') a.textContent = `L’enregistrement échoue (${err?.name || 'erreur'}). Ne ferme pas l’app : elle réessaie. Libère de l’espace et note l’essentiel sur papier.`; });
Sync.surEtat(actualiser);
S.surChangement(q => { if (q === 'ailleurs' && !document.activeElement?.matches('input,textarea')) page(); else actualiser(); });
function lancer() { const j = jourActuel(); if (!location.hash && j) history.replaceState(null, '', `#/jour/${j.id}`); page(); }
const libre = () => !document.activeElement?.matches('input,textarea');
const complete = S.demarrer(); if (complete) lancer(); else setTimeout(() => { if (!main.childElementCount) lancer(); }, 1500);
S.relireBase().then(change => { if (main.childElementCount && change && libre()) page(); }, e => console.error(e));
S.recupererAncienne(actualiser).then(() => { if (!main.childElementCount) lancer(); }, e => { console.error(e); if (!main.childElementCount) lancer(); actualiser(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg => {
  const pret = w => { if (w && navigator.serviceWorker.controller) { const b = $('#maj'); b.hidden = false; b.onclick = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('activer'); }; } };
  pret(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') pret(w); }); });
}).catch(() => {});
