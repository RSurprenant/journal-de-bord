import test from 'node:test'; import assert from 'node:assert/strict';
import * as c from '../js/calc.js'; import { declinaison } from '../js/magnetisme.js'; import { versLatLong, estUtm } from '../js/soleil.js';
const eq = assert.equal;
test('déclinaison (référence : pygeomag, WMM2025)', () => { for (const [p, v] of [[[48.83, -64.48], -17.01], [[51.55, -68.05], -17.23], [[45.5, -73.57], -13.57], [[51.1, -115.4], 13.77]]) assert.ok(Math.abs(declinaison('2027-01-01', p) - v) < .01); eq(declinaison('2030-01-02', [48, -64]), null); eq(declinaison('2018-10-03', [51, -68]), null); });
test('temps estimé, règle du guide', () => {
  eq(c.estimer({ distance: 3000, vitesse: 3 }), 60); eq(c.estimer({ distance: 3000, dplus: 330, dmoins: 330, vitesse: 3 }), 140); eq(c.estimer({ distance: 5000, vitesse: 3, pct: 20 }), 120);
  eq(c.estimer({ distance: null, vitesse: 3 }), null); eq(c.estimer({ distance: 3000, dplus: null, vitesse: 3 }), null); eq(c.parseVitesse('2 à 3'), null); eq(c.parseVitesse('2,5 km/h'), 2.5); eq(c.parseRythme('', 60), 60); eq(c.parseRythme('0', 20), 0); eq(c.parseRythme('beaucoup', 20), null); eq(c.parsePourcent('+20 %'), 20);
  assert.ok(Math.abs(c.vitesseDeduite({ distance: 3000, dplus: 330, dmoins: 330, reel: 140, montee: 60, descente: 20, pct: 0 }) - 3) < 1e-9);
});
test('estimé automatique dans les totaux, écrit d’abord', () => { const r = c.itineraire([{ estimeAuto: 60 }, { estime: '1 h 30', estimeAuto: 10 }, { estime: 'long', estimeAuto: 10 }], {}); eq(r.estime.t, 150); eq(r.estime.flou, 1); });
test('tendances', () => {
  const P = c.SEUILS.pression, T = c.SEUILS.temp;
  eq(c.tendance(1000, 1000.5, 180, P), '→'); eq(c.tendance(998, 996, 180, P), '↘'); eq(c.tendance(1000, 993, 180, P), '↓'); eq(c.tendance(5, 11, 180, T), '↑'); eq(c.tendance(5, 8, 180, T), '↗'); eq(c.tendance(5, 9, 20, T), null); eq(c.tendance(5, 9, 800, T), null);
  eq(c.parsePression('99,8 kPa'), 998); eq(c.parsePression('996'), 996); eq(c.parsePression('30'), null); eq(c.parseTemp('−5 °C'), -5); eq(c.parseTemp('5-6'), null);
});
test('lat/long', () => { eq(versLatLong([48.83, -64.48]), "48° 49,80' N, 64° 28,80' O"); eq(versLatLong([48.99999999, -64]), "49° 00,00' N, 64° 00,00' O"); assert.ok(estUtm('19U 554 800 E, 5 702 200 N')); assert.ok(!estUtm('48.83, -64.48')); });
