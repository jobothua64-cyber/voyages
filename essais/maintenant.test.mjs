import test from 'node:test';
import assert from 'node:assert/strict';
import { proposer } from '../app/coeur/maintenant.js';
const F = 'Europe/Madrid', S = { sagrada: 'absolu', bar: 'voir', musee: 'voir', place: 'trier', loin: 'absolu', vu: 'vu', cafe: 'voir' }, st = i => S[i] || 'trier';
const L = [
  { id: 'sagrada', nom: 'La Sagrada de nuit', pos: [41.4036, 2.1744], duree: 90, prix: { plein: 0, gratuit: true }, horaires: { type: 'heures', vu: '2026-12-29', regles: [{ h: ['09:00-18:00'] }], eclaire: { de: '18:00', a: '22:00', mois: '12-01>01-06' } } },
  { id: 'place', nom: 'Une place', pos: [41.3995, 2.1720], duree: 10, prix: { plein: 0, gratuit: true }, horaires: { type: 'dehors' } },
  { id: 'musee', nom: 'Un musée', pos: [41.4010, 2.1700], duree: 60, abri: true, prix: { plein: 12 }, horaires: { type: 'heures', vu: '2026-12-20', regles: [{ h: ['10:00-19:00'] }] } },
  { id: 'cafe', nom: 'Un café', pos: [41.4000, 2.1735], duree: 30, abri: true, prix: { plein: 6 }, horaires: { type: 'inconnu' } },
  { id: 'loin', nom: 'Très loin', pos: [41.36, 2.10], duree: 60, horaires: { type: 'dehors' } },
  { id: 'vu', nom: 'Déjà vu', pos: [41.4035, 2.1740], duree: 10, horaires: { type: 'dehors' } }];
const ici = [41.4000, 2.1730], q = (h, x = {}) => proposer(L, st, { ici, quand: new Date(`2026-12-29T${h}:00+01:00`), fuseau: F, ...x });
test('situation 1 : à 20 h, la Sagrada est prévenue avant de s’éteindre', () => { const r = q('20:00')[0]; assert.equal(r.id, 'sagrada'); assert.match(r.raisons.join(), /s’éteint à 22 h/); assert.equal(r.partirAvant, '21 h 38'); });
test('situation 1 bis : à 21 h 48, trop tard, elle n’est plus proposée', () => { assert.ok(!q('21:48').some(r => r.id === 'sagrada')); });
test('situation 3 : jamais un lieu déjà vu, trop loin ou fermé', () => { const r = q('21:00').map(x => x.id); assert.ok(!r.includes('vu') && !r.includes('loin') && !r.includes('musee')); });
test('situation 4 : 40 minutes avant une réservation, rien qui mette en retard', () => { const r = q('15:00', { rdv: { dans: 40, pos: [41.3990, 2.1700] } }).map(x => x.id); assert.ok(r.includes('place') && !r.includes('musee')); });
test('situation 5 : il pleut, seulement à l’abri, et on dit ce qui n’est pas vérifié', () => { const r = q('15:00', { pluie: true }); assert.deepEqual(r.map(x => x.id), ['musee', 'cafe']); assert.match(r[1].raisons.join(), /pas vérifiés/); });
test('trois idées au plus, chacune avec une raison', () => { const r = q('16:00'); assert.ok(r.length <= 3 && r.every(x => x.raisons.length >= 2)); });
