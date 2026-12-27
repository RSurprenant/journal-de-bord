// Données : une fiche = { id, type, parent, f:{champ:texte}, t:{champ:horodatage}, h:[versions remplacées] }.
// Chaque champ a son horodatage : l'import (et plus tard la synchro) fusionne champ par champ.
export const recs = new Map();
const TYPES = new Set(['sortie', 'jour', 'segment', 'meteo', 'note', 'neige', 'essai']);
let db, ecoute = () => {}, etatEcoute = () => {};
const canal = 'BroadcastChannel' in self ? new BroadcastChannel('journal') : null;
export const surChangement = f => { ecoute = f; };
export const surEtat = f => { etatEcoute = f; };

const etape = n => self.etape?.(n);
/** Si la base ne répond pas (connexion de la page précédente encore retenue), on redemande au lieu d'attendre sans fin. */
export function ouvrir() {
  return new Promise((ok, ko) => {
    let fini = false, essais = 0;
    const essai = () => { if (fini || essais >= 4) return; const n = ++essais; etape(`base demandée (${n})`); ouvrirBase().then(b => { if (fini) return b.close(); fini = true; db = b; rejouer(); etape('données lues'); ok(); }, e => { if (!fini) { fini = true; ko(e); } }); setTimeout(essai, 1200); };
    essai();
  });
}
function ouvrirBase() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('journal-de-bord', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fiches', { keyPath: 'id' });
    r.onerror = () => ko(r.error);
    r.onsuccess = () => {
      const b = r.result; etape('base ouverte');
      b.onversionchange = () => b.close();
      const q = b.transaction('fiches').objectStore('fiches').getAll();
      q.onsuccess = () => { q.result.forEach(x => { if (!recs.has(x.id)) recs.set(x.id, x); }); ok(b); };
      q.onerror = () => ko(q.error);
    };
  });
}
// Écriture à chaque frappe ; les frappes arrivées pendant une écriture partent ensemble dans la suivante.
let attente = new Set(), enCours = false, lotEnCours = [];
// Copie immédiate des fiches pas encore confirmées par la base : elle survit à une coupure entre deux frappes.
const CLE = 'attente_' + Math.random().toString(36).slice(2);
function copier() {
  try { const ids = new Set([...lotEnCours, ...attente]); ids.size ? localStorage.setItem(CLE, JSON.stringify([...ids].map(id => recs.get(id)))) : localStorage.removeItem(CLE); } catch {}
}
function rejouer() {
  let cles = []; try { cles = Object.keys(localStorage).filter(k => k.startsWith('attente_') && k !== CLE); } catch {}
  for (const k of cles) {
    try { for (const x of JSON.parse(localStorage.getItem(k))) if (x?.id && TYPES.has(x.type) && x.f && x.t) { fusionner({ ...x, h: x.h || [] }, false); attente.add(x.id); } } catch {}
    copier(); try { localStorage.removeItem(k); } catch {}
  }
  if (attente.size) ecrire();
}
function ecrire() {
  if (enCours || !attente.size) return;
  const lot = lotEnCours = [...attente]; attente = new Set(); enCours = true; etatEcoute('cours');
  const echec = e => { lot.forEach(id => attente.add(id)); lotEnCours = []; enCours = false; etatEcoute('erreur', e); setTimeout(ecrire, 3000); };
  try {
    const tx = db.transaction('fiches', 'readwrite', { durability: 'strict' }), s = tx.objectStore('fiches');
    lot.forEach(id => s.put(recs.get(id)));
    tx.oncomplete = () => { enCours = false; lotEnCours = []; copier(); canal?.postMessage(lot); attente.size ? ecrire() : etatEcoute('ok'); };
    tx.onabort = () => echec(tx.error);
  } catch (e) { echec(e); }
}
// En quittant la page : écrire ce qui attend, puis libérer la base pour la page suivante.
addEventListener('pagehide', () => {
  if (!db) return;
  try { if (attente.size) { const s = db.transaction('fiches', 'readwrite').objectStore('fiches'); attente.forEach(id => s.put(recs.get(id))); } } catch {}
  db.close(); canal?.close();
});
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
canal && (canal.onmessage = ({ data }) => {
  if (!db) return;
  const s = db.transaction('fiches').objectStore('fiches');
  data.forEach(id => { s.get(id).onsuccess = e => { const x = e.target.result; if (x) { fusionner(x, false); ecoute('ailleurs'); } }; });
});

/** Fiche neuve, gardée en mémoire : elle n'est enregistrée qu'à la première valeur écrite. */
export function creer(type, parent, f = {}) {
  const r = { id: crypto.randomUUID(), type, parent: parent || '', f: {}, t: {}, h: [] };
  for (const k in f) if (f[k] !== '') { r.f[k] = f[k]; r.t[k] = Date.now(); }
  return r;
}
export function enregistrer(r) { recs.set(r.id, r); attente.add(r.id); copier(); ecrire(); }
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
