import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lieu, toutControler } from '../outils/controle.mjs';
import { etatA } from '../app/coeur/horaires.js';
const V = { cadre: [2, 41, 3, 42] }, bon = { id: 'x1', nom: 'X', types: ['vue'], pos: [41.4, 2.2], precision: 'exacte', horaires: { type: 'heures', vu: '2027-01-02', source: 'https://x', regles: [{ jours: 'ma-di', h: ['10:00-18:00'] }] }, prix: { plein: 3 } };
test('un lieu bien écrit passe, un lieu abîmé est arrêté', () => {
  assert.deepEqual(lieu(bon, V).e, []);
  for (const x of [{ pos: [48, 2] }, { id: 'X 1' }, { types: ['truc'] }, { horaires: { type: 'heures', regles: [{ h: ['10h-18h'] }], vu: '2027-01-02' } }, { horaires: { type: 'heures', regles: [{ h: ['10:00-18:00'] }] } }, { horaires: { type: 'heures', vu: '2027-01-02', exceptions: [{ date: '2027-01-02' }] } }]) assert.ok(lieu({ ...bon, ...x }, V).e.length, JSON.stringify(x));
});
test('tout ce qui est public est propre : aucune erreur, rien de privé', () => { const r = toutControler(fileURLToPath(new URL('..', import.meta.url))); assert.deepEqual(r.err, []); });
test('avril 2027 : aucun lieu à horaires n’est annoncé ouvert avec les heures de décembre', () => {
  const L = JSON.parse(readFileSync(new URL('../villes/barcelone/lieux.json', import.meta.url), 'utf8')).filter(l => l.horaires.type === 'heures' && !l.horaires.regles?.length), q = new Date('2027-04-10T12:00:00+02:00');
  assert.ok(L.every(l => etatA(l.horaires, q, 'Europe/Madrid').ouvert === null), L.length + ' lieux');
});
test('le 29 décembre 2026 à midi, les heures relevées ressortent', () => {
  const L = JSON.parse(readFileSync(new URL('../villes/barcelone/lieux.json', import.meta.url), 'utf8')), q = new Date('2026-12-29T12:00:00+01:00'), e = L.map(l => etatA(l.horaires, q, 'Europe/Madrid').ouvert);
  assert.ok(e.filter(x => x === true).length > 100 && e.filter(x => x === false).length > 10);
});
