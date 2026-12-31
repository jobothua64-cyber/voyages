import test from 'node:test';
import assert from 'node:assert/strict';
import { facadeAuSoleil, leverCoucher, position } from '../app/coeur/soleil.js';
import { local } from '../app/coeur/horaires.js';
const B = [41.4036, 2.1744], F = 'Europe/Madrid', pres = (a, b, e = 3) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
test('Barcelone le 28 décembre 2026 : lever 8 h 17, coucher 17 h 28', () => { const s = leverCoucher(new Date('2026-12-28T12:00:00Z'), ...B); pres(local(s.lever, F).min, 8 * 60 + 17); pres(local(s.coucher, F).min, 17 * 60 + 28); });
test('Biarritz au solstice d’été : coucher vers 21 h 53', () => { const s = leverCoucher(new Date('2026-06-21T12:00:00Z'), 43.4832, -1.5586); pres(local(s.coucher, 'Europe/Paris').min, 21 * 60 + 53, 4); });
test('à midi solaire, le soleil est au sud', () => { const p = position(new Date('2026-03-20T11:59:00Z'), ...B); pres(p.azimut, 180, 4); pres(p.hauteur, 48.5, 1.5); });
test('Sagrada : la façade de la Nativité regarde le nord-est, celle de la Passion le sud-ouest', () => {
  const n = facadeAuSoleil('2027-04-10', ...B, 45), p = facadeAuSoleil('2027-04-10', ...B, 225), h = x => local(x, F).min;
  assert.ok(h(n[0][0]) < 9 * 60 && h(n[0][1]) < 13 * 60, 'Nativité le matin'); assert.ok(h(p[0][0]) > 11 * 60 && h(p.at(-1)[1]) > 19 * 60, 'Passion l’après-midi');
});
