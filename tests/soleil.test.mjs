import test from 'node:test'; import assert from 'node:assert/strict';
import { soleil, parseCoord, versUtm, lieuConnu } from '../js/soleil.js';
const pres = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
test('coordonnées', () => {
  const g = parseCoord('19U 554 800 E, 5 702 200 N'); pres(g[0], 51.47, .01); pres(g[1], -68.21, .01);
  for (const x of ['19U 0554 800mE, 5 702 200mN', '19U 554800 5702200', '19u 554 800 e 5 702 200 n']) { const p = parseCoord(x); pres(p[0], g[0], 1e-9); pres(p[1], g[1], 1e-9); }
  for (const x of ['48.83, -64.48', '48,83, -64,48', '48.83 N 64.48 O', '48° 49\' 48" N, 64° 28\' 48" O', '48°49.8’ N 64°28.8’ W']) { const p = parseCoord(x); pres(p[0], 48.83, 1e-6); pres(p[1], -64.48, 1e-6); }
  for (const x of ['574 032', '48.83, 64.48', 'au bord du lac', '', '19U 12 E, 5 N']) assert.equal(parseCoord(x), null, x);
  for (const [a, b] of [[48.83, -64.48], [47.38, -61.87], [51.5, -68]]) { const p = parseCoord(versUtm(a, b)); pres(p[0], a, 1e-5); pres(p[1], b, 1e-5); }
});
test('lieux connus', () => { assert.equal(lieuConnu('monts groulx').nom, 'Monts Groulx'); assert.equal(lieuConnu('Réserve faunique de Matane, secteur est').nom, 'Réserve faunique de Matane'); assert.equal(lieuConnu('Pic du Brûlé'), null); });
test('soleil à Gaspé et cas polaire', () => {
  const s = soleil('2026-12-26', [48.83, -64.48]); pres(s.lever, Date.parse('2026-12-26T12:10:51Z'), 6e4); pres(s.coucher, Date.parse('2026-12-26T20:26:20Z'), 6e4); // référence : bibliothèque astral
  assert.equal(soleil('2027-06-21', [75, -90]), null);
});
