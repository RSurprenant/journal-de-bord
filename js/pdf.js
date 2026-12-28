// Dessine le PDF à partir de données simples ({t: texte, a: calculé}). Aucun accès au stockage ici.
import { trouver, VENTS } from './symboles.js';
const L = 612, H = 792, G = 34, LG = L - 2 * G, BAS = 44, PAS = 11.6, T = 9.4;
let charge;
const script = u => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => ko(new Error('Le module PDF ne s’est pas chargé.')); document.head.append(s); });
const outils = () => (charge ??= Promise.all([script('vendor/pdf-lib.min.js'), script('vendor/fontkit.umd.min.js'), ...['400', '600', 'titre'].map(n => fetch(`fonts/pdf-${n}.ttf`).then(r => { if (!r.ok) throw new Error('Police du PDF introuvable.'); return r.arrayBuffer(); }))])
  .then(r => r.slice(2)).catch(e => { charge = null; throw e; }));
// Flèches absentes de la police : dessinées dans une case de 10 x 10
const FLECHES = { '↑': 'M5 9V1M2 4l3-3 3 3', '↗': 'M2 8l6-6M3.500 2H8v4.500', '→': 'M1 5h8M6 2l3 3-3 3', '↘': 'M2 2l6 6M3.500 8H8V3.500', '↓': 'M5 1v8M2 6l3 3 3-3' };
const v = (t, a) => (t && typeof t === 'object' ? t : { t: t || '', a });

export async function creerPdf(jours, titre) {
  const polices = await outils(), { PDFDocument, rgb } = self.PDFLib, doc = await PDFDocument.create(); doc.registerFontkit(self.fontkit);
  const [N, B, C] = await Promise.all(polices.map(p => doc.embedFont(p)));
  const enc = rgb(.07, .13, .1), dx = rgb(.33, .42, .36), li = rgb(.66, .73, .66), ble = rgb(.06, .33, .61), fo = rgb(.11, .29, .2), fd = rgb(.92, .955, .91);
  doc.setTitle(titre); doc.setLanguage('fr-CA'); doc.setCreator('Journal de bord');
  /* ³ et œ sont dans la police */ const connus = new Set(N.getCharacterSet()); let rempl = 0, page, y, jour, repete = null;
  const net = s => [...String(s ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\t\u202f\u2007\u2009]/g, ' ').replace(/[\ufe0f\u200b-\u200d\u2060]/g, '').replace(/′/g, '’').replace(/″/g, '”')]
    .map(c => (c === '\n' || FLECHES[c] || connus.has(c.codePointAt(0)) ? c : (rempl++, '?'))).join('');
  const lc = new Map(), larg = (s, f, t) => { let w = 0; for (const c of s) { const k = c + (f === N ? 0 : f === B ? 1 : 2); if (!lc.has(k)) lc.set(k, FLECHES[c] ? 1 : f.widthOfTextAtSize(c, 100) / 100); w += lc.get(k); } return w * t; };
  function couper(s, w, f = N, t = T) {
    const out = [];
    for (const par of s.split('\n')) {
      let l = '';
      for (let mot of par.split(/(?<= )/)) {
        if (larg((l + mot).trimEnd(), f, t) <= w) { l += mot; continue; }
        if (l) { out.push(l.trimEnd()); l = ''; }
        while (larg(mot.trimEnd(), f, t) > w) { let n = 1; while (n < mot.length && larg(mot.slice(0, n + 1), f, t) <= w) n++; out.push(mot.slice(0, n)); mot = mot.slice(n); }
        l = mot;
      }
      out.push(l.trimEnd());
    }
    while (out.length > 1 && !out.at(-1)) out.pop();
    return out;
  }
  const trace = (d, x, y0, ech, e, coul) => page.drawSvgPath(d, { x, y: y0, scale: ech, borderColor: coul, borderWidth: e, borderLineCap: 1 });
  function ecrire(s, x, y0, f, t, coul) {
    let buf = ''; const vider = () => { if (buf) { page.drawText(buf, { x, y: y0, font: f, size: t, color: coul }); x += larg(buf, f, t); buf = ''; } };
    for (const c of s) if (FLECHES[c]) { vider(); trace(FLECHES[c], x + .5, y0 + t * .82, t * .09, .9, coul); x += t; } else buf += c;
    vider();
  }
  function symbole(corps, x, haut, t, coul) {
    const k = t / 24;
    for (const e of new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${corps}</svg>`, 'image/svg+xml').documentElement.children) {
      const plein = e.classList.contains('plein'), o = { borderColor: coul, borderWidth: (+(e.getAttribute('stroke-width') || 1.8)) * k, ...(plein && { color: coul }) };
      if (e.tagName === 'circle') page.drawEllipse({ x: x + e.getAttribute('cx') * k, y: haut - e.getAttribute('cy') * k, xScale: e.getAttribute('r') * k, yScale: e.getAttribute('r') * k, ...o });
      else page.drawSvgPath(e.getAttribute('d'), { x, y: haut, scale: k, ...o, borderWidth: +(e.getAttribute('stroke-width') || 1.8) * k, borderLineCap: 1 });
    }
  }
  function boussole(dir, x, haut) {
    const r = 11, cx = x + r + 1, cy = haut - r - 1, n = ({ W: 'O', NW: 'NO', SW: 'SO' })[dir] || dir, i = VENTS.indexOf(n); if (i < 0) return;
    const a = i * Math.PI / 4, px = Math.sin(a), py = Math.cos(a), pt = (d, s = 0) => ({ x: cx + px * d + py * s, y: cy + py * d - px * s });
    page.drawEllipse({ x: cx, y: cy, xScale: r, yScale: r, borderColor: li, borderWidth: .8 }); page.drawLine({ start: { x: cx, y: cy + r }, end: { x: cx, y: cy + r - 3 }, thickness: 1.2, color: dx });
    page.drawLine({ start: pt(r - 1), end: pt(-6), thickness: 1.3, color: enc }); for (const s of [-3.5, 3.5]) page.drawLine({ start: pt(-6), end: pt(-1.5, s), thickness: 1.3, color: enc });
  }
  function nouvelle(suite) {
    page = doc.addPage([L, H]); y = H - G;
    ecrire(couper(net(jour.titre), LG - 190, C, 17)[0], G, y - 13, C, 17, fo);
    const d = net(jour.sous), w = larg(d, N, 9.5); ecrire(d, L - G - w, y - 12, N, 9.5, dx);
    page.drawLine({ start: { x: G, y: y - 20 }, end: { x: L - G, y: y - 20 }, thickness: 2, color: fo }); y -= 32; if (suite) y += 2;
  }
  const place = h => { if (y - h < BAS) nouvelle(true); };
  function titreSec(s, min = 70) { place(min); y -= 4; ecrire(s, G, y - 11, C, 14, enc); y -= 18; }
  /** Rangée de cases. Case : { w (part), e (étiquette), v, tete, syms, vent, min }. Les longs textes continuent à la page suivante. */
  function rangee(cases) {
    const tot = cases.reduce((s, c) => s + c.w, 0), px = 4; let x = G;
    const cs = cases.map(c => { const w = c.w / tot * LG, val = v(c.v), f = c.tete ? B : N, t = c.tete ? 8.6 : T, r = { ...c, x, wpx: w, a: val.a && !!val.t, f, t, lignes: couper(net(val.t), w - 2 * px, f, t), et: c.e ? couper(net(c.e), w - 2 * px, B, 7.6) : [] }; x += w; return r; });
    let premier = true;
    do {
      const hEt = premier ? Math.max(...cs.map(c => c.et.length)) * 9 : 0, hS = premier && cs.some(c => c.syms?.length || c.vent) ? 26 : 0;
      const reste = Math.max(...cs.map(c => c.lignes.length)), mini = premier ? Math.max(...cs.map(c => c.min || 1)) : 1;
      const besoin = 7 + hEt + hS + Math.max(Math.min(reste, 4), Math.min(mini, 4)) * PAS; if (y - besoin < BAS) { nouvelle(true); if (repete) { const t = repete; repete = null; rangee(t); repete = t; } }
      const n = Math.min(Math.max(reste, mini), Math.floor((y - BAS - 7 - hEt - hS) / PAS)), h = 7 + hEt + hS + n * PAS;
      for (const c of cs) {
        const der = c.plus && c.lignes.length <= n ? c.lignes.length - 1 : -1;
        page.drawRectangle({ x: c.x, y: y - h, width: c.wpx, height: h, borderColor: li, borderWidth: .7, ...(c.tete && { color: fd }) });
        if (premier) { c.et.forEach((s, i) => ecrire(s, c.x + px, y - 9 - i * 9, B, 7.6, dx)); let sx = c.x + px; for (const s of c.syms || []) if (sx + 22 <= c.x + c.wpx) { symbole(s, sx, y - 3 - hEt, 22, enc); sx += 26; } if (c.vent) boussole(c.vent, c.x + px, y - 2 - hEt); }
        c.lignes.splice(0, n).forEach((s, i) => { const yy = y - 10.5 - hEt - (c.tete ? 0 : hS) - i * PAS, bout = i === der && s.endsWith(c.plus) ? s.slice(0, -c.plus.length) : s; ecrire(bout, c.x + px, yy, c.f, c.t, c.a ? ble : enc); if (bout !== s) ecrire(c.plus, c.x + px + larg(bout, c.f, c.t), yy, c.f, c.t, ble); });
      }
      y -= h; premier = false;
    } while (cs.some(c => c.lignes.length));
  }
  const etq = (w, e, val, o) => ({ w, e, v: val, ...o }), tete = (w, t) => ({ w, v: t, tete: true });
  for (jour of jours) {
    const J = jour, V = J.v; nouvelle();
    titreSec('Plan d’itinéraire');
    rangee([etq(2.5, 'Lieu', V.lieu), etq(1.9, 'Activité', V.activite), etq(2.4, 'Date', V.date), etq(1, 'Jour', J.numero), etq(2.4, 'Responsable de sortie', V.responsable)]);
    rangee([etq(2.8, 'Références des cartes', V.cartes), etq(1.7, 'Déclinaison magnétique', V.declinaison), etq(1.7, 'Système géodésique', V.geodesie), etq(2.2, 'Guides de référence', V.guides), etq(1.8, 'Azimut de secours', V.azimutSecours)]);
    rangee([etq(3, 'Planification : risques et obstacles anticipés', V.planif, { min: 3 }), ...(!J.ski && V.demiTour ? [etq(1, 'Heure de demi-tour', V.demiTour)] : [])]);
    rangee([etq(1, 'Rétrospection : risques et obstacles rencontrés, observations', V.retro, { min: 3 })]);
    y -= 6; titreSec('Segments', 90); const W = [.6, 2.4, 1.05, .95, 1, 2.6, .95, .95];
    const teteSeg = ['N°', 'Lieu et coordonnées', 'Azimut magn.', 'Distance', 'Dénivelé', 'Terrain et sources de risque', 'Temps estimé', 'Temps réel'].map((t, i) => tete(W[i], t)); rangee(teteSeg); repete = teteSeg;
    const lieu = (n, c) => { const a = v(n), b = v(c); return { t: [a.t, b.t].filter(Boolean).join('\n'), a: (a.a || !a.t) && (b.a || !b.t) }; };
    rangee([etq(W[0], '', 'Dép.'), etq(W[1], '', lieu(V.dep_nom, V.dep_coord)), etq(W[2], '', ''), etq(W[3], '', ''), etq(W[4], '', V.dep_alt && v(V.dep_alt).t ? { t: `Alt. ${J.unites(v(V.dep_alt).t, 'm')}`, a: v(V.dep_alt).a } : ''), etq(W[5], '', V.dep_terrain), etq(W[6], '', ''), etq(W[7], '', '')]);
    J.segments.forEach((s, i) => rangee([etq(W[0], '', String(i + 1)), etq(W[1], '', lieu(s.nom, s.coord)), etq(W[2], '', s.azimut), etq(W[3], '', s.distance), etq(W[4], '', s.deniv), etq(W[5], '', s.terrain), etq(W[6], '', s.estime), etq(W[7], '', s.reel)]));
    const t = J.totaux; repete = null; rangee([tete(W[0] + W[1] + W[2], 'Totaux'), etq(W[3], '', t.distance), etq(W[4], '', t.deniv), etq(W[5], '', t.note), etq(W[6], '', t.estime), etq(W[7], '', t.reel)]);
    rangee([etq(1, 'Distance parcourue (km)', V.distance), etq(1, 'Vitesse moyenne de déplacement (km/h)', V.vitesse), etq(1, 'Vitesse globale, arrêts compris (km/h)', V.vitesseGlobale)]);

    nouvelle(); titreSec('Localisations'); const Q = [1.1, 2, 2, 2], P = ['dep', 'din', 'arr'];
    rangee([tete(Q[0], ''), tete(1, 'Lever'), tete(1, 'Départ'), tete(1, 'Dîner, début'), tete(1, 'Dîner, fin'), tete(1, 'Arrivée estimée'), tete(1, 'Arrivée')]);
    rangee([tete(Q[0], 'Heure'), ...['lever', 'depart', 'dinerDebut', 'dinerFin', 'arriveeEstimee', 'arrivee'].map(k => etq(1, '', V[k]))]);
    for (const [k, n] of [['nom', 'Endroit'], ['zone', 'Zone AEQ'], ['coord', 'Coordonnées'], ['alt', 'Altitude (m)'], ['site', 'Détails du site'], ['eau', 'Source d’eau']]) rangee([tete(Q[0], n), ...P.map(p => etq(2, '', V[`${p}_${k}`]))]);
    y -= 6; titreSec('Météorologie', 150); const M = J.meteo;
    rangee([tete(1.1, ''), ...['Matin (6 h à 12 h)', 'Après-midi (12 h à 18 h)', 'Soir (18 h à 24 h)', 'Nuit (0 h à 6 h)'].map(x => tete(1.5, x))]);
    const ligne = (n, f, o = () => ({})) => rangee([tete(1.1, n), ...M.map(m => etq(1.5, '', m ? f(m) : '', m ? o(m) : {}))]), j2 = (...x) => x.filter(Boolean).join(' ');
    ligne('Heure', m => m.heureTxt); ligne('Température', m => j2(J.unites(m.temp, '°C'), m.tempTend || m.auto.tempTend), m => ({ plus: !m.tempTend && m.auto.tempTend }));
    ligne('Nuages et nébulosité', m => [m.ciel, m.nuages].filter(Boolean).join('\n'), m => ({ syms: trouver(`${m.ciel} ; ${m.nuages}`) }));
    ligne('Précipitations et autres', m => m.precip, m => ({ syms: trouver(m.precip) })); ligne('Pression', m => j2(m.pressionTxt, m.pressionTend || m.auto.pressionTend), m => ({ plus: !m.pressionTend && m.auto.pressionTend }));
    ligne('Vent, force', m => J.unites(m.vent, 'km/h')); ligne('Vent, provenance', m => m.ventDir, m => ({ vent: m.ventDir.trim().toUpperCase().replace(/-/g, '') })); if (M.some(m => m?.texte)) ligne('Remarque', m => m.texte);
    rangee([etq(1, 'Lever du soleil', V.soleilLever), etq(1, 'Coucher du soleil', V.soleilCoucher)]);
    rangee([etq(1, 'Prévision météo : bulletin quotidien', V.bulletin, { min: 3 }), etq(1, 'Prévision météo : interprétation terrain', V.interpretation, { min: 3 })]);
    if (J.autresReleves.length) { y -= 6; titreSec('Autres relevés', 50); for (const r of J.autresReleves) rangee([etq(1.6, '', r.quand), etq(7, '', r.t)]); }

    if (J.rando) {
    y -= 6; titreSec('Données spécifiques à l’activité', 230);
    rangee([etq(2, 'Nom et numéro des sentiers', V.sentiers), etq(1, 'Dénivelé total', t.deniv), etq(1, 'Degré de pente', V.pente)]);
    rangee([etq(1, 'État du sentier', V.etatSentier, { min: 2 }), etq(1, 'Autres données', V.autres, { min: 2 })]);
    }
    if (J.mer || J.riviere) {
      y -= 6; titreSec(J.mer && J.riviere ? 'Sur l’eau' : J.mer ? 'Mer' : 'Rivière et lac', J.rando ? 150 : 260);
      rangee([etq(1.4, 'Embarcations', V.embarcations), etq(1.3, 'Mise à l’eau', V.miseEau), etq(1.3, 'Sortie de l’eau', V.sortieEau), etq(1, 'Température de l’eau', J.unites(v(V.eauTemp).t, '°C'))]);
      if (J.mer) { rangee([etq(1, 'Type de plan d’eau', V.planEau), etq(1, 'Courants prévus', V.courants), etq(1, 'Prévisions de surf ou de houle', V.surf)]); rangee([etq(2, 'Marées (heures et hauteurs)', V.marees), etq(1, 'Phase de la lune', V.lune), etq(1, 'Bouées et aides à la navigation', V.bouees)]); }
      if (J.riviere) rangee([etq(1, 'Débit (m³/s)', V.debit), etq(1.6, 'Station et heure du relevé', V.debitSource), etq(1.2, 'Niveau de l’eau', V.niveau), etq(1, 'Pente (m/km)', V.penteRiviere), etq(1, 'Glace (cm)', V.glace)]);
      for (const n of J.eaux) rangee([etq(1, '', n.quand), etq(7, '', n.t)]);
      rangee([etq(1, 'Vent maximum du groupe', { t: J.unites(v(V.limiteVent).t, 'km/h'), a: v(V.limiteVent).a }), etq(1, 'Vagues maximum du groupe', { t: J.unites(v(V.limiteVagues).t, 'm'), a: v(V.limiteVagues).a }), etq(2, 'Vêtements pour l’eau', V.vetements)]); rangee([etq(1, 'Échappatoires sur le trajet', V.echappatoires)]);
    }
    if (J.ski) {
      y -= 6; titreSec('Ski et neige', 150);
      rangee([etq(3, 'Bulletin d’avalanche', V.avBulletin), etq(1, 'Heure de demi-tour', V.demiTour)]); rangee([etq(1, 'Danger, zone alpine', V.dangerAlpin), etq(1, 'Danger, limite forestière', V.dangerLimite), etq(1, 'Danger, sous la limite', V.dangerForet)]);
      rangee([etq(1, 'Problèmes d’avalanche', V.avProblemes), etq(1, 'Terrain prévu', V.avTerrain)]); for (const n of J.neiges) rangee([etq(1, '', n.quand), etq(7, '', n.t)]);
      rangee([etq(1, 'Ce qu’on a skié', V.skie, { min: 2 }), etq(1, 'Ce qu’on a évité, et pourquoi', V.evite, { min: 2 })]);
    }
    y -= 6; titreSec('Autres informations et commentaires', 80);
    rangee([etq(1, '', V.commentaires, { min: J.notes.length ? 1 : 4 })]);
    for (const n of J.notes) rangee([etq(1, '', n.quand), etq(7, '', n.t)]);
  }
  const ps = doc.getPages(), d = net(`Journal de bord. En bleu : calculé ou repris par l’app, non confirmé.${rempl ? ' « ? » : caractère impossible à imprimer.' : ''}`);
  ps.forEach((p, i) => { page = p; ecrire(d, G, 25, N, 7.8, dx); const s = `Page ${i + 1} de ${ps.length}`; ecrire(s, L - G - larg(s, N, 7.8), 25, N, 7.8, dx); });
  return doc.save();
}
