import test from 'node:test'; import assert from 'node:assert/strict';
import { ligneDuJour, planifier, clarte } from '../js/ligne.js';
import { soleil } from '../js/soleil.js';
const S = { aube: 402, lever: 438, coucher: 934, nuit: 970 }, base = { maintenant: 620, soleil: S, demiTour: 780, eta: 725, restants: [{ id: 'a', est: 130 }, { id: 'b', est: 55 }] };
const types = r => r.rangs.map(x => `${x.type}@${x.t}`).join(' ');
test('exemple du mont Albert', () => {
  const r = ligneDuJour(base); assert.equal(types(r), 'maintenant@620 point@725 point@780 demi@780 heure@840 coucher@934 nuit@970');
  assert.deepEqual(r.rangs.map(x => x.trajet), [true, true, false, false, false, false, false]); assert.equal(r.rangs.at(-1).clarte, 'nuit'); assert.equal(r.rangs.reduce((a, x) => a + x.duree, 0), 350);
});
test('sans estimation, un point ne reçoit pas de place sur la ligne', () => {
  const r = ligneDuJour({ ...base, restants: [{ id: 'a', est: 130 }, { id: 'b', est: null }, { id: 'c', est: 10 }] }); assert.deepEqual(r.sansHeure.map(x => x.id), ['b', 'c']); assert.equal(types(r).match(/point/g).length, 1);
  assert.equal(ligneDuJour({ ...base, eta: null }).sansHeure.length, 2); assert.equal(ligneDuJour({ ...base, parti: false }).sansHeure.length, 2);
});
test('en retard : la suite repart de maintenant', () => { const r = ligneDuJour({ ...base, maintenant: 760 }); assert.equal(r.retard, 725); assert.equal(r.rangs.find(x => x.type === 'point').t, 815); });
test('demi-tour passé, puis rentré', () => {
  assert.equal(ligneDuJour({ ...base, maintenant: 800 }).passe, true); assert.equal(ligneDuJour({ ...base, maintenant: 800 }).rangs.some(x => x.type === 'demi'), false);
  const r = ligneDuJour({ ...base, maintenant: 800, rentre: true }); assert.equal(r.passe, false); assert.equal(r.rangs.some(x => x.type === 'point'), false);
});
test('après le coucher, et sans soleil connu', () => { assert.equal(ligneDuJour({ ...base, maintenant: 1000 }).rangs[0].clarte, 'nuit'); assert.equal(types(ligneDuJour({ maintenant: 600 })), 'maintenant@600'); assert.equal(clarte(300), 'jour'); });
test('avant l’aube', () => assert.equal(types(ligneDuJour({ maintenant: 380, soleil: S })).startsWith('maintenant@380 aube@402 lever@438'), true));
test('planifier s’arrête à la première estimation manquante', () => assert.deepEqual(planifier(490, [140, 130, null, 5]), [630, 760, null, null]));
test('crépuscule civil : de 25 à 45 min en Gaspésie', () => { for (const d of ['2026-12-27', '2027-03-20', '2027-06-21']) { const a = soleil(d, [48.9, -66.2]), b = soleil(d, [48.9, -66.2], 96), m = (b.coucher - a.coucher) / 6e4; assert.ok(m > 25 && m < 45, `${d} ${m}`); } });
