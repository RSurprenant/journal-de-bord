import test from 'node:test'; import assert from 'node:assert/strict'; import * as T from '../js/trace.js';
const pres = (a, b, t) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
test('distance et cap (référence : geographiclib)', () => { pres(T.dist([48.83, -64.48], [48.84, -64.47]), 1332.53, .5); pres(T.cap([48.83, -64.48], [48.84, -64.47]), 33.43, .2); });
test('dénivelé : bruit ignoré, bilan exact', () => {
  let d = T.denivele([100, 300, 200, 500, 0]); assert.deepEqual(d, { plus: 500, moins: 600 }); // exemple du guide, page 15
  d = T.denivele(Array.from({ length: 401 }, (_, i) => 100 + i + (i % 2 ? 2 : -2) * (i > 0 && i < 400))); pres(d.plus, 400, 3); pres(d.moins, 0, 3);
  d = T.denivele([100, 101, 100, 101, 100]); pres(d.plus, 0, 1); assert.equal(T.denivele([1, null, 2]), null);
});
const ligne = Array.from({ length: 101 }, (_, i) => [48.8 + i * 1e-3, -66, 400 + i]);
test('passages, bouts nommés, repère trop loin', () => {
  const { points, cum, loin } = T.passages(ligne, [{ nom: 'Lac', p: [48.85, -66.0005] }, { nom: 'Refuge', p: [48.8001, -66] }, { nom: 'Ailleurs', p: [48.85, -65.9] }]);
  assert.deepEqual(points.map(p => p.nom), ['Refuge', 'Lac', 'Fin du tracé']); assert.equal(loin, 1); pres(points[1].s, cum.at(-1) / 2, 5);
  const t = T.troncon(ligne, cum, points[0].s, points[1].s); pres(t.deniv.plus, 50, .5); pres(t.cap, 0, .1); pres(t.a[2], 450, .5);
});
test('aller-retour : passe deux fois', () => { const ar = [...ligne, ...ligne.slice(0, -1).reverse()], { points } = T.passages(ar, [{ nom: 'Lac', p: [48.85, -66] }, { nom: 'Stationnement', p: [48.8, -66] }]); assert.deepEqual(points.map(p => [p.nom, !!p.retour]), [['Stationnement', false], ['Lac', false], ['Lac', true], ['Stationnement', true]]); });
