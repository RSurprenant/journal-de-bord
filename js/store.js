// Données : une fiche = { id, type, parent, f:{champ:texte}, t:{champ:horodatage}, h:[versions remplacées] }.
// Chaque champ a son horodatage : l'import (et plus tard la synchro) fusionne champ par champ.
export const recs = new Map();
const TYPES = new Set(['sortie', 'jour', 'segment', 'meteo', 'note', 'neige', 'essai']);
let db, ecoute = () => {}, etatEcoute = () => {};
const canal = 'BroadcastChannel' in self ? new BroadcastChannel('journal') : null;
export const surChangement = f => { ecoute = f; };
export const surEtat = f => { etatEcoute = f; };

// Une app cachée ne garde jamais la base : un vieil onglet mis en veille par Android bloquerait toutes les autres copies.
let ouverture = null, pret = false;
export const estPret = () => pret;
export let etape = 'démarrage';
function connexion() {
  if (db) return Promise.resolve(db);
  etape = 'ouverture de la base';
  return ouverture ??= new Promise((ok, ko) => {
    const r = indexedDB.open('journal-de-bord', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fiches', { keyPath: 'id' });
    r.onerror = () => ko(r.error);
    r.onsuccess = () => { const b = r.result; b.onversionchange = () => { b.close(); if (db === b) db = null; }; b.onclose = () => { if (db === b) db = null; }; ok(b); };
  }).then(b => { ouverture = null; return db = b; }, e => { ouverture = null; throw e; });
}
/** Lit la base et la fusionne avec ce qui est en mémoire (une autre copie a pu écrire entre-temps). */
export async function ouvrir() {
  const b = await connexion(); etape = 'lecture des sorties';
  await new Promise((ok, ko) => {
    const q = b.transaction('fiches').objectStore('fiches').getAll();
    q.onsuccess = () => { q.result.forEach(x => fusionner(x, false)); ok(); }; q.onerror = () => ko(q.error);
  });
  pret = true; etape = 'prêt';
}
function liberer() { if (document.hidden && db && pret && !enCours && !attente.size) { db.close(); db = null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) liberer(); else if (pret && !db) ouvrir().then(() => ecoute('ailleurs'), () => {}); });
// Écriture à chaque frappe ; les frappes arrivées pendant une écriture partent ensemble dans la suivante.
let attente = new Set(), enCours = false;
async function ecrire() {
  if (enCours || !attente.size) return;
  const lot = [...attente]; attente = new Set(); enCours = true; etatEcoute('cours');
  const echec = e => { lot.forEach(id => attente.add(id)); enCours = false; etatEcoute('erreur', e); setTimeout(ecrire, 3000); };
  try {
    const b = db || await connexion(), tx = b.transaction('fiches', 'readwrite', { durability: 'strict' }), s = tx.objectStore('fiches');
    lot.forEach(id => s.put(recs.get(id)));
    tx.oncomplete = () => { enCours = false; canal?.postMessage(lot); if (attente.size) ecrire(); else { etatEcoute('ok'); liberer(); } };
    tx.onabort = () => echec(tx.error);
  } catch (e) { if (e?.name === 'InvalidStateError') db = null; echec(e); }
}
canal && (canal.onmessage = ({ data }) => {
  if (!db || !pret) return; // relue au retour à l'écran
  const s = db.transaction('fiches').objectStore('fiches');
  data.forEach(id => { s.get(id).onsuccess = e => { const x = e.target.result; if (x) { fusionner(x, false); ecoute('ailleurs'); } }; });
});

/** Fiche neuve, gardée en mémoire : elle n'est enregistrée qu'à la première valeur écrite. */
export function creer(type, parent, f = {}) {
  const r = { id: crypto.randomUUID(), type, parent: parent || '', f: {}, t: {}, h: [] };
  for (const k in f) if (f[k] !== '') { r.f[k] = f[k]; r.t[k] = Date.now(); }
  return r;
}
export function enregistrer(r) { recs.set(r.id, r); attente.add(r.id); ecrire(); }
export function ecrireChamp(r, k, v) {
  if ((r.f[k] || '') === v) return;
  r.f[k] = v; r.t[k] = Math.max(Date.now(), (r.t[k] || 0) + 1);
  enregistrer(r); ecoute('champ');
}
export const lire = (r, k) => (r && r.f[k]) || '';
export const vide = r => !Object.entries(r.f).some(([k, v]) => v && !k.startsWith('_') && k !== 'ordre');
export const supprimer = r => ecrireChamp(r, '_supprime', '1');
export const restaurer = r => ecrireChamp(r, '_supprime', '');
export const estSupprime = r => r.f._supprime === '1';
export const enfants = (parent, type) => [...recs.values()].filter(r => r.type === type && r.parent === parent && !estSupprime(r))
  .sort((a, b) => (+a.f.ordre || 0) - (+b.f.ordre || 0) || (a.id < b.id ? -1 : 1));
export const sorties = corbeille => [...recs.values()].filter(r => r.type === 'sortie' && estSupprime(r) === !!corbeille);

function fusionner(d, garder) {
  const l = recs.get(d.id);
  if (!l) { recs.set(d.id, d); return { neuf: 1, maj: 0, versions: 0 }; }
  let maj = 0, versions = 0;
  const archiver = (k, v, t) => {
    if (!garder || !v || k === 'ordre' || k.startsWith('_') || l.h.some(x => x.k === k && x.v === v)) return;
    l.h.push({ k, v, t }); if (l.h.length > 40) l.h.shift(); versions++;
  };
  for (const x of d.h) if (!l.h.some(y => y.k === x.k && y.v === x.v)) l.h.push(x);
  for (const k of Object.keys(d.f)) {
    const a = l.f[k] || '', b = d.f[k] || '', ta = l.t[k] || 0, tb = d.t[k] || 0;
    if (a === b) { l.t[k] = Math.max(ta, tb); continue; }
    if (tb > ta || (tb === ta && b > a)) { archiver(k, a, ta); l.f[k] = b; l.t[k] = tb; maj++; }
    else archiver(k, b, tb);
  }
  return { neuf: 0, maj, versions };
}
export const exporter = () => JSON.stringify({ format: 'journal-de-bord', version: 2, date: new Date().toISOString(), fiches: [...recs.values()] }, null, 1);

export function importer(texte) {
  let j; try { j = JSON.parse(texte); } catch { throw new Error('Ce fichier n’est pas une sauvegarde lisible.'); }
  if (j?.format !== 'journal-de-bord' || !Array.isArray(j.fiches)) throw new Error('Ce fichier ne vient pas du Journal de bord.');
  if (j.version > 2) throw new Error('Cette sauvegarde vient d’une version plus récente de l’app. Mets l’app à jour, puis réessaie.');
  const propres = j.fiches.map(x => {
    if (!x || typeof x.id !== 'string' || !x.id || !TYPES.has(x.type) || typeof x.f !== 'object' || !x.f) throw new Error('Sauvegarde abîmée : une fiche est illisible. Rien n’a été importé.');
    const r = { id: x.id, type: x.type, parent: String(x.parent || ''), f: {}, t: {}, h: [] };
    for (const [k, v] of Object.entries(x.f)) if (typeof v === 'string' && /^\w+$/.test(k) && k !== '__proto__') { r.f[k] = v; r.t[k] = Number(x.t?.[k]) || 0; }
    if (Array.isArray(x.h)) r.h = x.h.filter(y => y && typeof y.k === 'string' && typeof y.v === 'string').map(y => ({ k: y.k, v: y.v, t: Number(y.t) || 0 }));
    return r;
  });
  const bilan = { neuf: 0, maj: 0, versions: 0 };
  for (const r of propres) { const b = fusionner(r, true); for (const k in bilan) bilan[k] += b[k]; attente.add(r.id); }
  ecrire(); ecoute('import'); return bilan;
}
