import test from 'node:test'; import assert from 'node:assert/strict';
import * as c from '../js/calc.js';
const eq = assert.equal;
test('distances', () => {
  eq(c.parseDist('4500'), 4500); eq(c.parseDist('4 500 m'), 4500); eq(c.parseDist('4,5 km'), 4500); eq(c.parseDist('10,2', 'km'), 10200);
  for (const x of ['4,5', '5-6', 'environ 4 km', '4,500 m', '', '3']) eq(c.parseDist(x), null, x);
});
test('dénivelés', () => { eq(c.parseDeniv('+315'), 315); eq(c.parseDeniv('-170 m'), 170); eq(c.parseDeniv('300 pi'), null); });
test('durées', () => {
  eq(c.parseDuree('2H15'), 135); eq(c.parseDuree('1 h 30'), 90); eq(c.parseDuree('90 min'), 90); eq(c.parseDuree('1,5 h'), 90); eq(c.parseDuree('2h'), 120);
  for (const x of ['2', '2-3 h', 'long', '1h75']) eq(c.parseDuree(x), null, x);
});
test('heures', () => {
  for (const x of ['7 h 15', '7h15', '7:15', '7 15', '0715']) eq(c.parseHeure(x), 435, x);
  eq(c.parseHeure('7h'), 420); eq(c.parseHeure('0 h 05'), 5);
  for (const x of ['vers 7h', '25h00', '7']) eq(c.parseHeure(x), null, x);
});
test('dates', () => {
  const n = new Date(2026, 11, 26, 17);
  eq(c.parseDate('03 10 18', n), '2018-10-03'); eq(c.parseDate('3 octobre 2026', n), '2026-10-03'); eq(c.parseDate('demain', n), '2026-12-27');
  eq(c.parseDate('1er août', n), '2026-08-01'); eq(c.parseDate('samedi 26 déc. 2026', n), '2026-12-26');
  eq(c.parseDate('31 02 2026', n), null); eq(c.parseDate('3 ju 2026', n), null);
  eq(c.fmtDate('2026-12-26'), 'samedi 26 décembre 2026'); eq(c.plusJours('2026-10-31', 2), '2026-11-02'); eq(c.ecartJours('2026-03-07', '2026-03-10'), 3);
});
test('exemple des monts Groulx : 5 h 30 de déplacement, 1,85 km/h', () => {
  const r = c.itineraire([
    { distance: '4500', dplus: '315', dmoins: '0', estime: '2H15', arrivee: '11 45' },
    { distance: '1700', dplus: '275', dmoins: '0', estime: '1H15', arrivee: '14 00' },
    { distance: '3500', dplus: '70', dmoins: '170', estime: '1H30', arrivee: '15 45' }],
    { depart: '9 30', dinerDebut: '11 45', dinerFin: '12 30' });
  eq(r.distance.t, 9700); eq(r.dmoins.t, 170); eq(r.estime.t, 300); eq(r.reel.t, 330);
  assert.deepEqual(r.segs.map(s => s.reel), [135, 90, 105]); eq(c.fmtNum(c.vitesse(10200, 330), 2), '1,85');
});
test('arrêts, valeurs floues, désordre', () => {
  let r = c.itineraire([{ distance: '5-6 km', arrivee: '10 h 00', reparti: '10 h 20' }, { distance: '2 km', arrivee: '11 h 00' }], { depart: '9 h 00' });
  eq(r.segs[1].reel, 40); eq(r.distance.flou, 1); eq(r.distance.t, 2000);
  r = c.itineraire([{ arrivee: '8 h 00' }], { depart: '9 h 00' }); eq(r.segs[0].reel, null);
  r = c.itineraire([{ arrivee: '10 h 00', reel: 'plus long que prévu' }], { depart: '9 h 00' }); eq(r.segs[0].reel, null); eq(r.reel.flou, 1);
  r = c.itineraire([{ arrivee: '13 h 00' }], { depart: '12 h 15', dinerDebut: '12 h 00', dinerFin: '12 h 30' }); eq(r.segs[0].reel, 30);
});
test('nuit', () => {
  eq(c.periode('2 h 00', '2026-10-04', '2026-10-03'), 'Nuit'); eq(c.periode('4 h', '2026-10-03', '2026-10-03'), 'Avant l’aube');
  eq(c.periode('6 h 00', '', ''), 'Matin'); eq(c.periode('18 h 00'), 'Soir');
});
test('nombres', () => { eq(c.fmtNum(12345.6, 1), '12\u00a0345,6'); eq(c.fmtKm(9700), '9,7 km'); });
