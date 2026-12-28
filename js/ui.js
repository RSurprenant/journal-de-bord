import { ecrireChamp, lire } from './store.js';
import { svg } from './symboles.js';
import { parseDate, parseHeure, fmtDate, fmtHeure } from './calc.js';
import { versUtm, versLatLong, parseCoord, estUtm } from './soleil.js';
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
  zone.value = lire(r, k); if (o.pas) zone.inputMode = 'text';
  const ecrire = v => { ecrireChamp(r, k, v); if (zone.value !== v) zone.value = v; };
  zone.addEventListener('input', () => ecrire(zone.value));
  const bas = h('div', { class: 'calcul', hidden: true }), lu = h('span', { class: 'aide', hidden: true }), conv = o.position && h('span', { class: 'calcul', hidden: true }), sym = h('span');
  const bloc = h('div', { class: `champ ${o.classe || ''}` }, h('label', { for: id }, label, ' ', sym), o.avant && vivant(() => { const x = o.avant(); return x && h('span', { class: 'avant' }, x); }), h('div', { class: 'saisie' }, zone, o.pas && [['−', 'un de moins', -1], ['+', 'un de plus', 1]].map(([t, n, d]) => h('button', { type: 'button', class: 'ico pas1', 'aria-label': `${label} : ${n}`, onclick: () => { const v = o.pas(zone.value || o.depart?.() || '0'); if (v !== null) ecrire(String(v + d).replace('.', ',')); } }, t)),
    o.heure && boutonHeure(ecrire, zone, label), o.date && boutonDate(ecrire, zone, label), o.position && boutonPosition(ecrire, label)),
    o.heure && o.heure() && h('button', { class: 'maintenant', type: 'button', 'aria-label': `${label} : maintenant`, onclick: () => ecrire(maintenant()) }, 'Maintenant'), bas, lu, conv, o.aide && h('span', { class: 'aide' }, o.aide));
  let cle = null;
  surMaj(() => {
    const v = lire(r, k), c = !v && o.calc ? o.calc() : null;
    if (zone.value !== v) zone.value = v;
    zone.placeholder = c || o.ex || ''; bloc.classList.toggle('calc', !!c);
    const src = typeof o.source === 'function' ? o.source() : ''; if (cle !== `${c}|${src}`) { cle = `${c}|${src}`; bas.hidden = !c; bas.replaceChildren(...(c ? [(typeof o.source === 'function' ? o.source() : o.source) || 'Calculé', h('button', { type: 'button', 'aria-label': `Confirmer ${label} : ${c}`, onclick: () => ecrire(c) }, 'Confirmer')] : [])); }
    if (o.date) { const d = parseDate(v); lu.hidden = !v; lu.textContent = d ? fmtDate(d) : 'Date non reconnue, gardée telle quelle'; }
    if (conv) { const x = v || c || '', p = parseCoord(x), u = estUtm(x); conv.hidden = !p; conv.textContent = p ? `${u ? 'Lat/long' : 'UTM'} : ${u ? versLatLong(p) : versUtm(...p)}${o.nad?.() ? '. Carte NAD27 : le GPS et cette conversion peuvent différer de la carte d’environ 200 m.' : ''}` : ''; }
    if (o.symboles) sym.replaceChildren(...o.symboles(v).map(svg));
  });
  if (o.puces) {
    const groupe = (l, titre) => { const b = h('div', { class: `puces ${o.disposition || ''}`, role: 'group', 'aria-label': titre || label }, l.map(([v, t, s]) => puce(r, k, v, t, s, o.mode, ecrire))); return titre ? h('details', { class: 'choix' }, h('summary', {}, titre), b) : b; };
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
/** Choix de l'heure dans l'app : grosses touches, sans dépendre du sélecteur du téléphone. */
export function choisirHeure(titre, valeur, suite) {
  const d0 = new Date(); let t = parseHeure(valeur) ?? d0.getHours() * 60 + d0.getMinutes();
  const p2 = n => String(n).padStart(2, '0'), maj = [];
  const touche = (txt, nom, actif, clic) => { const b = h('button', { type: 'button', class: 'puce', 'aria-label': nom, onclick: () => { clic(); maj.forEach(f => f()); } }, txt); if (actif) maj.push(() => b.setAttribute('aria-pressed', actif())); return b; };
  const lu = h('output', { class: 'lu' }), ok = h('button', { type: 'button', class: 'btn fort', onclick: () => { const v = fmtHeure(t); dlg.close(); suite(v); } });
  maj.push(() => { lu.textContent = fmtHeure(t); ok.textContent = `Inscrire ${fmtHeure(t)}`; });
  const pas = n => () => { t = (t + n + 1440) % 1440; };
  const dlg = h('dialog', { class: 'heure', 'aria-label': titre }, h('h2', {}, titre),
    h('div', { class: 'pas' }, touche('- 1 min', 'Une minute de moins', null, pas(-1)), lu, touche('+ 1 min', 'Une minute de plus', null, pas(1))),
    h('h3', {}, 'Heure'), h('div', { class: 'touches', role: 'group', 'aria-label': 'Heure' }, Array.from({ length: 24 }, (_, x) => touche(x, `${x} h`, () => Math.floor(t / 60) === x, () => { t = x * 60 + t % 60; }))),
    h('h3', {}, 'Minutes'), h('div', { class: 'touches', role: 'group', 'aria-label': 'Minutes' }, Array.from({ length: 12 }, (_, x) => touche(p2(x * 5), `${x * 5} min`, () => t % 60 === x * 5, () => { t = Math.floor(t / 60) * 60 + x * 5; }))),
    h('div', { class: 'fin' }, h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Annuler'), ok));
  maj.forEach(f => f()); dlg.addEventListener('close', () => dlg.remove()); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg); dlg.showModal(); ok.focus({ preventScroll: true });
}
const boutonHeure = (ecrire, zone, label) => h('button', { class: 'ico', type: 'button', title: 'Choisir l’heure', 'aria-label': `${label} : choisir l’heure`, onclick: () => choisirHeure(label, zone.value, ecrire) }, svg(horloge));
/** Vide à l'ouverture si le champ est vide : choisir une date déjà affichée ne déclencherait aucun changement. */
function boutonDate(ecrire, zone, label) {
  const d = h('input', { class: 'selecteur', type: 'date', tabindex: '-1', 'aria-hidden': 'true' });
  d.addEventListener('change', () => { if (d.value) ecrire(d.value.split('-').reverse().join('/')); });
  return h('span', { class: 'hote' }, d, h('button', { class: 'ico', type: 'button', title: 'Choisir la date', 'aria-label': `${label} : choisir la date`, onclick: () => { d.value = parseDate(zone.value) || ''; try { d.showPicker(); } catch { d.focus(); d.click(); } } }, svg(calendrier)));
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
/** titre : texte, ou [texte, resume()] pour montrer ce que la section contient quand elle est fermée. */
export function section(cle, titre, defaut, ...contenu) {
  const [nom, resume] = [titre].flat();
  const d = h('details', { class: 'sec', id: cle, open: ouverts[cle] ?? defaut }, h('summary', {}, resume ? h('span', {}, nom, vivant(() => { const x = resume(); return h('small', { class: x ? null : 'vide' }, x || 'Rien de noté'); })) : nom), h('div', { class: 'contenu' }, contenu));
  return retenir(d, cle);
}
/** Retient ce que la personne ouvre ou ferme. L'état par défaut n'est pas retenu : il doit suivre la journée. */
function retenir(d, cle) {
  let connu = d.open;
  d.addEventListener('toggle', () => { if (d.open === connu) return; connu = ouverts[cle] = d.open; try { sessionStorage.setItem('ouverts', JSON.stringify(ouverts)); } catch {} });
  return d;
}
/** Bloc repliable avec un résumé toujours à jour. resume() renvoie [titre, détail, heure]. */
export function repli(cle, classe, resume, ...contenu) {
  const defaut = Array.isArray(classe) && classe[1]; classe = [classe].flat()[0];
  return retenir(h('details', { class: `repli ${classe}`, id: cle, open: ouverts[cle] ?? defaut }, h('summary', {}, vivant(() => { const [t, d, q] = resume(); return [q !== undefined && h('time', { class: q?.[1] ? 'calcule' : null }, q?.[0] || ''), h('span', {}, h('b', {}, t), d && h('small', {}, d))]; })), h('div', { class: 'dedans' }, contenu)), cle);
}
export const plier = (cle, ouvert) => { ouverts[cle] = ouvert; };
export function montrer(id) { const e = document.getElementById(id); if (!e) return; for (let s = e.closest('details'); s; s = s.parentElement.closest('details')) s.open = true; e.scrollIntoView({ block: 'start' }); }
