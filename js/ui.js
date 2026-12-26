import { ecrireChamp, lire } from './store.js';
import { svg } from './symboles.js';
import { parseDate, fmtDate, fmtHeure, iso } from './calc.js';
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
    o.heure && o.heure() && h('button', { class: 'ico', type: 'button', title: 'Inscrire l’heure actuelle', 'aria-label': `${label} : inscrire l’heure actuelle`, onclick: () => ecrire(maintenant()) }, svg(horloge)),
    o.date && boutonDate(ecrire, zone, label)), bas, lu, o.aide && h('span', { class: 'aide' }, o.aide));
  let cle = null;
  surMaj(() => {
    const v = lire(r, k), c = !v && o.calc ? o.calc() : null;
    if (zone.value !== v) zone.value = v;
    zone.placeholder = c || o.ex || ''; bloc.classList.toggle('calc', !!c);
    if (cle !== c) { cle = c; bas.hidden = !c; bas.replaceChildren(...(c ? [o.source || 'Calculé', h('button', { type: 'button', 'aria-label': `Confirmer ${label} : ${c}`, onclick: () => ecrire(c) }, 'Confirmer')] : [])); }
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
function boutonDate(ecrire, zone, label) {
  const d = h('input', { type: 'date', tabindex: '-1', 'aria-hidden': 'true', style: 'position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0;border:0;pointer-events:none' });
  d.addEventListener('change', () => { if (d.value) { const [a, m, j] = d.value.split('-'); ecrire(`${j}/${m}/${a}`); } });
  return h('span', { style: 'position:relative;display:flex' }, d, h('button', { class: 'ico', type: 'button', title: 'Ouvrir le calendrier', 'aria-label': `${label} : ouvrir le calendrier`, onclick: () => { d.value = parseDate(zone.value) || iso(new Date()); d.showPicker?.(); } }, svg(calendrier)));
}
let minuterie;
export function toast(txt, annuler) {
  document.querySelector('.toast')?.remove(); clearTimeout(minuterie);
  const t = h('div', { class: 'toast', role: 'status' }, h('span', {}, txt), h('button', { onclick: () => { t.remove(); annuler?.(); } }, annuler ? 'Annuler' : 'Fermer'));
  document.body.append(t); minuterie = setTimeout(() => t.remove(), annuler ? 10000 : 6000);
}
const ouverts = JSON.parse(sessionStorage.getItem('ouverts') || '{}');
export function section(cle, titre, defaut, ...contenu) {
  const d = h('details', { class: 'sec', id: cle, open: ouverts[cle] ?? defaut }, h('summary', {}, titre), h('div', { class: 'contenu' }, contenu));
  d.addEventListener('toggle', () => { ouverts[cle] = d.open; try { sessionStorage.setItem('ouverts', JSON.stringify(ouverts)); } catch {} });
  return d;
}
export function montrer(id) { const e = document.getElementById(id); if (!e) return; const s = e.closest('details.sec'); if (s) s.open = true; e.scrollIntoView({ block: 'start' }); }
