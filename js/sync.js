// Synchronisation avec Firestore. L'app ne l'attend jamais : sans réseau, sans compte ou si Firebase tombe, tout continue sur l'appareil.
// Chaque fiche est un document { json, maj }. La fusion se fait champ par champ, le plus récent gagne, l'autre version d'un vrai conflit est gardée.
import * as S from './store.js';
// Identifiants publics du projet : ce sont les règles Firestore qui protègent les données.
const CONFIG = { apiKey: 'AIzaSyCkZ3XbBQRXSQWCGdlGqESer_8T067rhCU', authDomain: 'journal-de-bord-3bb8e.firebaseapp.com', projectId: 'journal-de-bord-3bb8e', appId: '1:35464394349:web:8ad42dc3d5caea6110b164' };
const lireLS = k => { try { return localStorage.getItem(k); } catch { return null; } }, ecrireLS = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
let F, auth, bd, chargement, prevenir = () => {}, enCours = false, encore = false, minuterie = null, relance = 0;
export const etat = { pret: false, compte: null, erreur: '', actif: lireLS('sync_actif') === '1', quand: +lireLS('sync_quand') || 0, travaille: false };
export const surEtat = f => { prevenir = f; };
const dire = o => { Object.assign(etat, o); prevenir(); };

// ---------- Ce qui a déjà été envoyé : { uid, curseur: [s, ns], envoye: { id: [empreinte, horodatage] } }
let memo = null;
function lireMemo(uid) { try { memo = JSON.parse(lireLS('sync_memo')); } catch {} if (memo?.uid !== uid || !memo.envoye) memo = { uid, curseur: [0, 0], envoye: {} };
  if (memo.types !== S.NB_TYPES) { memo.types = S.NB_TYPES; memo.curseur = [0, 0]; } } // nouveaux types de fiches : relire ce qu'une ancienne version avait ignoré
const garderMemo = () => ecrireLS('sync_memo', JSON.stringify(memo));
function empreinte(r) {
  const s = JSON.stringify(Object.keys(r.t).sort().map(k => [k, r.f[k] || '', r.t[k]])); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length}`;
}
const dernier = r => Math.max(0, ...Object.values(r.t));
const aEnvoyer = () => (memo ? [...S.recs.values()].filter(r => memo.envoye[r.id]?.[0] !== empreinte(r)) : []);
export const nbAEnvoyer = () => aEnvoyer().length;

export function charger() {
  return chargement ??= import('../vendor/firebase.js').then(m => {
    F = m; const app = F.initializeApp(CONFIG);
    auth = F.initializeAuth(app, { persistence: F.browserLocalPersistence, popupRedirectResolver: F.browserPopupRedirectResolver }); bd = F.getFirestore(app);
    F.onAuthStateChanged(auth, u => { if (u) { lireMemo(u.uid); ecrireLS('sync_actif', '1'); } dire({ pret: true, actif: !!u, compte: u && { email: u.email, uid: u.uid } }); if (u) tour(); });
  }).catch(e => { chargement = null; dire({ erreur: message(e) }); });
}
export async function connecter() {
  dire({ erreur: '' });
  try { const p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); await F.signInWithPopup(auth, p); }
  catch (e) { dire({ erreur: message(e) }); }
}
/** Les données restent sur l'appareil et dans Firebase. */
export async function deconnecter() { await F.signOut(auth); ecrireLS('sync_actif', null); ecrireLS('sync_memo', null); memo = null; dire({ actif: false, compte: null, erreur: '', quand: 0 }); ecrireLS('sync_quand', null); }
function message(e) {
  const c = String(e?.code || ''), m = { 'auth/popup-closed-by-user': 'Connexion annulée.', 'auth/cancelled-popup-request': 'Connexion annulée.', 'auth/popup-blocked': 'Chrome a bloqué la fenêtre de connexion. Autorise les fenêtres pop-up pour ce site, puis réessaie.',
    'auth/unauthorized-domain': 'Ce site n’est pas autorisé dans Firebase. Ajoute rsurprenant.github.io dans Authentication, Settings, Authorized domains.', 'auth/operation-not-allowed': 'La connexion Google n’est pas activée dans Firebase (Authentication, Sign-in method).',
    'permission-denied': 'Firebase refuse ce compte. Vérifie que l’adresse écrite dans les règles Firestore est exactement celle-ci, et que les règles sont publiées.', 'resource-exhausted': 'Quota gratuit du jour atteint. La synchro reprendra demain ; tout reste enregistré ici.', 'not-found': 'La base Firestore n’existe pas encore dans le projet.' }[c];
  return m || (!navigator.onLine || /network|unavailable|délai|Failed to fetch/i.test(c + e?.message) ? 'Pas de réseau. La synchro reprendra toute seule.' : `La synchro a échoué (${c || e?.message || 'erreur'}). Elle réessaiera.`);
}

/** Fusionne une fiche reçue. Conflit seulement si le champ a changé des deux côtés depuis le dernier échange. */
function recevoir(x) {
  const id = x.id, l = S.recs.get(id), base = memo.envoye[id]?.[1] ?? 0, sale = l && memo.envoye[id]?.[0] !== empreinte(l);
  const change = S.recevoir(x, sale ? (ta, tb) => ta > base && tb > base : null), r = S.recs.get(id);
  if (empreinte(r) === empreinte(x)) memo.envoye[id] = [empreinte(x), dernier(x)];
  return change;
}
const lireDoc = d => { const x = JSON.parse(d.get('json')); if (x.id !== d.id) throw new Error('fiche mal rangée'); return S.nettoyer(x); };
async function echanger() {
  const col = F.collection(bd, 'fiches'); let change = false, apres = null;
  for (;;) {
    const l = await F.getDocs(F.query(col, F.where('maj', '>=', new F.Timestamp(Math.max(0, memo.curseur[0] - 30), 0)), F.orderBy('maj'), ...(apres ? [F.startAfter(apres)] : []), F.limit(200)));
    for (const d of l.docs) { try { if (recevoir(lireDoc(d))) change = true; } catch (e) { console.error('fiche ignorée', d.id, e); } }
    if (l.docs.length) { apres = l.docs.at(-1); const m = apres.get('maj'); memo.curseur = [m.seconds, m.nanoseconds]; garderMemo(); }
    if (l.docs.length < 200) break;
  }
  if (change) S.annoncer();
  const file = aEnvoyer();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let r; (r = file.shift());) {
      const ref = F.doc(bd, 'fiches', r.id); let copie, recu = false;
      await F.runTransaction(bd, async t => { const d = await t.get(ref); if (d.exists()) recu = recevoir(lireDoc(d)) || recu; copie = structuredClone(S.recs.get(r.id)); t.set(ref, { json: JSON.stringify(copie), maj: F.serverTimestamp() }); });
      memo.envoye[r.id] = [empreinte(copie), dernier(copie)]; garderMemo(); if (recu) S.annoncer();
    }
  }));
}
const delai = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('délai dépassé')), ms))]);
export async function tour() {
  if (!etat.compte) return; if (enCours) { encore = true; return; }
  if (!navigator.onLine) return dire({ erreur: 'Pas de réseau. La synchro reprendra toute seule.' });
  enCours = true; dire({ travaille: true });
  try { await delai(echanger(), 90000); relance = 0; ecrireLS('sync_quand', String(Date.now())); dire({ quand: Date.now(), erreur: '' }); }
  catch (e) { console.warn(e); dire({ erreur: message(e) }); if (e?.code !== 'permission-denied') setTimeout(tour, Math.min(15000 * 2 ** relance++, 600000)); }
  enCours = false; dire({ travaille: false }); if (encore) { encore = false; bientot(); }
}
function bientot() { if (etat.compte && !minuterie) minuterie = setTimeout(() => { minuterie = null; tour(); }, 5000); }
addEventListener('fiche', bientot); addEventListener('online', () => (etat.compte ? tour() : etat.actif && charger()));
document.addEventListener('visibilitychange', () => { if (etat.compte && (!document.hidden || nbAEnvoyer())) tour(); });
setInterval(() => { if (etat.compte && !document.hidden) tour(); }, 180000);
if (etat.actif) setTimeout(charger, 1500); // après l'affichage : le démarrage ne dépend pas de Firebase
