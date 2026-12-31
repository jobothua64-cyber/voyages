import test from 'node:test';
import assert from 'node:assert/strict';
import { etatA, local } from '../app/coeur/horaires.js';
const F = 'Europe/Madrid', d = s => new Date(s);
const musee = { type: 'heures', vu: '2026-12-20', regles: [{ du: '04-01', au: '10-31', jours: 'ma-di', h: ['09:30-18:30'], derniere: '18:00' }, { du: '11-01', au: '03-31', jours: 'ma-sa', h: ['09:30-17:00'] }, { du: '11-01', au: '03-31', jours: 'di', h: ['09:30-14:30'] }], feries: [{ date: '12-25', h: [] }, { date: '12-26', h: ['10:00-14:00'] }], exceptions: [{ date: '2026-12-31', h: ['09:30-13:00'] }] };
test('saison, jour de la semaine, férié, exception', () => {
  assert.equal(etatA(musee, d('2026-12-29T10:00:00+01:00'), F).texte, 'Ouvert jusqu’à 17 h');
  assert.equal(etatA(musee, d('2027-01-03T15:00:00+01:00'), F).ouvert, false); // dimanche d'hiver, 14 h 30
  assert.equal(etatA(musee, d('2026-12-28T10:00:00+01:00'), F).texte, 'Fermé ce jour-là'); // lundi
  assert.equal(etatA(musee, d('2026-12-25T11:00:00+01:00'), F).ouvert, false);
  assert.equal(etatA(musee, d('2026-12-26T11:00:00+01:00'), F).texte, 'Ouvert jusqu’à 14 h');
  assert.equal(etatA(musee, d('2026-12-31T14:00:00+01:00'), F).ouvert, false);
  assert.equal(etatA(musee, d('2027-07-07T18:10:00+02:00'), F).entreeFinie, true);
});
test('un contrôle vieux de plus de 45 jours n’est plus « vérifié »', () => {
  assert.equal(etatA(musee, d('2026-12-29T10:00:00+01:00'), F).confiance, 'vérifié');
  assert.equal(etatA(musee, d('2027-04-10T11:00:00+02:00'), F).confiance, 'à revérifier');
});
test('horaires connus pour trois jours de décembre : en avril, on dit qu’on ne sait pas', () => {
  const h = { type: 'heures', vu: '2026-12-28', exceptions: ['28', '29', '30'].map(j => ({ date: '2026-12-' + j, h: ['09:30-17:00'] })) };
  assert.equal(etatA(h, d('2026-12-29T11:00:00+01:00'), F).ouvert, true);
  const a = etatA(h, d('2027-04-10T11:00:00+02:00'), F); assert.equal(a.ouvert, null); assert.match(a.texte, /pas vérifiés/);
});
test('un bar ouvert après minuit', () => {
  const h = { type: 'heures', vu: '2026-12-28', regles: [{ jours: 've-sa', h: ['19:00-02:30'] }] };
  assert.equal(etatA(h, d('2026-12-26T01:00:00+01:00'), F).texte, 'Ouvert jusqu’à 2 h 30'); // nuit du vendredi
  assert.equal(etatA(h, d('2026-12-28T01:00:00+01:00'), F).ouvert, false); // nuit du dimanche
});
test('l’heure de la ville, pas celle du téléphone', () => { assert.deepEqual(local(d('2026-07-01T23:30:00Z'), 'Asia/Tokyo'), { jour: '2026-07-02', min: 510, j: 4 }); });
test('fermeture inconnue : on ne dit pas d’heure inventée', () => { const h = { type: 'heures', vu: '2026-12-28', exceptions: [{ date: '2026-12-29', h: ['11:00-?'] }] }; assert.equal(etatA(h, d('2026-12-29T20:00:00+01:00'), F).texte, 'Ouvert, heure de fermeture inconnue'); assert.equal(etatA(h, d('2026-12-29T09:00:00+01:00'), F).texte, 'Ouvre à 11 h'); });
