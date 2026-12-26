import { ecrireChamp, lire } from './store.js';
import { svg } from './symboles.js';
import { parseDate, parseHeure, fmtDate, fmtHeure } from './calc.js';
import { versUtm } from './soleil.js';
export function h(tag, props, ...enf) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v;
    else if (k in e && typeof v === 'boolean') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...enf.flat(9).filter(x => x != null && x !== false && x !== ''));
  return e;
}
// Morceaux de page recalculés à chaque changement de donnée
let vivants = [], prevu = false;
export const viderVivants = () => { vivants = []; };
export const surMaj = f => { vivants.push(f); f(); };
export const vivant = f => { const e = h('div', { style: 'display:contents' }); surMaj(() => e.replaceChildren(...[f()].flat(9).filter(x => x != null && x !== false && x !== ''))); return e; };
export function actualiser() { if (!prevu) { prevu = true; requestAnimationFrame(() => { prevu = false; vivants.forEach(f => f()); }); } }
export const maintenant = () => { const d = new Date(); return fmtHeure(d.getHours() * 60 + d.getMinutes()); };
const horloge = '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.500 2"/>', calendrier = '<path d="M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7"/>';
let n = 0;
/**
 * Champ libre. Tout texte est accepté et enregistré à chaque frappe.
 * calc() : valeur proposée (calculée ou reprise), en bleu tant qu'elle n'est pas confirmée ou remplacée.
 * puces : [[texte, étiquette, svg]] raccourcis facultatifs ; mode 'ajout' ou 'remplace'.
 */
export function champ(r, k, label, o = {}) {
  const id = `c${++n}`, zone = o.long ? h('textarea', { id, rows: 3 }) : h('input', { id, type: 'text', autocomplete: 'off', enterkeyhint: 'next' });
  if (!o.long) zone.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault();
    const l = [...document.querySelectorAll('main input[type=text],main textarea')].filter(x => x.checkVisibility()); l[l.indexOf(zone) + 1]?.focus();
  });
  zone.value = lire(r, k);
  const ecrire = v => { ecrireChamp(r, k, v); if (zone.value !== v) zone.value = v; };
  zone.addEventListener('input', () => ecrire(zone.value));
  const bas = h('div', { class: 'calcul', hidden: true }), lu = h('span', { class: 'aide', hidden: true }), sym = h('span');
  const bloc = h('div', { class: `champ ${o.classe || ''}` }, h('label', { for: id }, label, ' ', sym), h('div', { class: 'saisie' }, zone,
    o.heure && boutonChoix('time', ecrire, zone, label), o.date && boutonChoix('date', ecrire, zone, label), o.position && boutonPosition(ecrire, label)),
    o.heure && o.heure() && h('button', { class: 'maintenant', type: 'button', 'aria-label': `${label} : maintenant`, onclick: () => ecrire(maintenant()) }, 'Maintenant'), bas, lu, o.aide && h('span', { class: 'aide' }, o.aide));
  let cle = null;
  surMaj(() => {
    const v = lire(r, k), c = !v && o.calc ? o.calc() : null;
    if (zone.value !== v) zone.value = v;
    zone.placeholder = c || o.ex || ''; bloc.classList.toggle('calc', !!c);
    const src = typeof o.source === 'function' ? o.source() : ''; if (cle !== `${c}|${src}`) { cle = `${c}|${src}`; bas.hidden = !c; bas.replaceChildren(...(c ? [(typeof o.source === 'function' ? o.source() : o.source) || 'Calculé', h('button', { type: 'button', 'aria-label': `Confirmer ${label} : ${c}`, onclick: () => ecrire(c) }, 'Confirmer')] : [])); }
    if (o.date) { const d = parseDate(v); lu.hidden = !v; lu.textContent = d ? fmtDate(d) : 'Date non reconnue, gardée telle quelle'; }
    if (o.symboles) sym.replaceChildren(...o.symboles(v).map(svg));
  });
  if (o.puces) {
    const groupe = (l, titre) => { const b = h('div', { class: 'puces', role: 'group', 'aria-label': titre || label }, l.map(([v, t, s]) => puce(r, k, v, t, s, o.mode, ecrire))); return titre ? h('details', { class: 'choix' }, h('summary', {}, titre), b) : b; };
    bloc.append(...(Array.isArray(o.puces) ? [groupe(o.puces)] : Object.entries(o.puces).map(([t, l]) => groupe(l, t))));
  }
  return bloc;
}
function puce(r, k, v, t, s, mode, ecrire) {
  const parts = () => lire(r, k).split(',').map(x => x.trim()).filter(Boolean);
  const b = h('button', { class: 'puce', type: 'button', title: t || v, onclick: () => {
    if (mode === 'ajout') { const p = parts(); ecrire((p.includes(v) ? p.filter(x => x !== v) : [...p, v]).join(', ')); } else ecrire(lire(r, k).trim() === v ? '' : v);
  } }, s && svg(s), h('span', {}, v, t && h('small', {}, ' ', t)));
  surMaj(() => b.setAttribute('aria-pressed', mode === 'ajout' ? parts().includes(v) : lire(r, k).trim() === v));
  return b;
}
/**
 * Ouvre le sélecteur du téléphone. Vide au départ si le champ est vide : sinon, choisir la date
 * ou l'heure déjà affichée ne déclenche aucun changement et rien ne s'inscrit.
 */
export function choisir(type, valeur, suite, hote = document.body) {
  document.querySelector('.selecteur')?.remove();
  const d = h('input', { class: 'selecteur', type, tabindex: '-1', 'aria-hidden': 'true' }); d.value = valeur || '';
  d.addEventListener('change', () => { if (!d.value) return; const x = d.value.split(type === 'date' ? '-' : ':'); suite(type === 'date' ? x.reverse().join('/') : fmtHeure(+x[0] * 60 + +x[1])); });
  hote.append(d); try { d.showPicker(); } catch { d.focus(); d.click(); }
}
export const heureInput = t => { const m = parseHeure(t); return m === null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
function boutonChoix(type, ecrire, zone, label) {
  const hote = h('span', { class: 'hote' }, h('button', { class: 'ico', type: 'button', title: type === 'date' ? 'Choisir la date' : 'Choisir l’heure', 'aria-label': `${label} : ${type === 'date' ? 'choisir la date' : 'choisir l’heure'}`,
    onclick: () => choisir(type, type === 'date' ? parseDate(zone.value) : heureInput(zone.value), ecrire, hote) }, svg(type === 'date' ? calendrier : horloge))); return hote;
}
function boutonPosition(ecrire, label) {
  const b = h('button', { class: 'ico', type: 'button', title: 'Inscrire ma position', 'aria-label': `${label} : inscrire ma position`, onclick: () => {
    if (!navigator.geolocation) return toast('Cet appareil ne donne pas sa position.');
    b.disabled = true; toast('Recherche de la position. À ciel ouvert, ça peut prendre une minute.');
    navigator.geolocation.getCurrentPosition(p => { b.disabled = false; ecrire(versUtm(p.coords.latitude, p.coords.longitude)); toast(`Position inscrite, précise à environ ${Math.round(p.coords.accuracy)} m (WGS84).`); },
      e => { b.disabled = false; toast(e.code === 1 ? 'Position refusée. Autorise-la pour ce site dans les réglages de Chrome.' : 'Position introuvable. Réessaie à ciel ouvert.'); }, { enableHighAccuracy: true, timeout: 90000, maximumAge: 0 });
  } }, svg('<circle cx="12" cy="12" r="6"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>')); return b;
}
let minuterie;
export function toast(txt, annuler, autre) {
  document.querySelector('.toast')?.remove(); clearTimeout(minuterie);
  const t = h('div', { class: 'toast', role: 'status' }, h('span', {}, txt), autre && h('button', { onclick: () => { t.remove(); autre[1](); } }, autre[0]), h('button', { onclick: () => { t.remove(); annuler?.(); } }, annuler ? 'Annuler' : 'Fermer'));
  document.body.append(t); minuterie = setTimeout(() => t.remove(), annuler ? 10000 : 6000);
}
const ouverts = JSON.parse(sessionStorage.getItem('ouverts') || '{}');
export function section(cle, titre, defaut, ...contenu) {
  const d = h('details', { class: 'sec', id: cle, open: ouverts[cle] ?? defaut }, h('summary', {}, titre), h('div', { class: 'contenu' }, contenu));
  d.addEventListener('toggle', () => { ouverts[cle] = d.open; try { sessionStorage.setItem('ouverts', JSON.stringify(ouverts)); } catch {} });
  return d;
}
export function montrer(id) { const e = document.getElementById(id); if (!e) return; const s = e.closest('details.sec'); if (s) s.open = true; e.scrollIntoView({ block: 'start' }); }
