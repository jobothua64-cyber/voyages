import test from 'node:test';
import assert from 'node:assert/strict';
import { cap, cote, distance, vers, viser } from '../app/coeur/viseur.js';
const sagrada = { id: 'sagrada', nom: 'Sagrada Família', pos: [41.4036, 2.1744], taille: 45, haut: true }, santpau = { id: 'santpau', nom: 'Sant Pau', pos: [41.4117, 2.1744], taille: 80 }, bar = { id: 'bar', nom: 'Un bar', pos: [41.4040, 2.1722] };
test('depuis la plaça de Gaudí, en regardant vers l’ouest : la Sagrada', () => {
  const ici = [41.4040, 2.1760], d = cap(ici, sagrada.pos); assert.equal(vers(d), 'l’ouest');
  const r = viser(ici, d + 8, [santpau, bar, sagrada]); assert.equal(r[0].id, 'sagrada'); assert.equal(r[0].ou, 'devant toi'); assert.ok(Math.abs(r[0].metres - 141) < 10);
});
test('dos tourné : elle n’est pas proposée', () => { const ici = [41.4040, 2.1760]; assert.ok(!viser(ici, cap(ici, sagrada.pos) + 180, [sagrada]).length); });
test('un monument haut se voit de loin, pas un bar', () => { const ici = [41.4117, 2.1744], r = viser(ici, 180, [sagrada, bar]).map(x => x.id); assert.deepEqual(r, ['sagrada']); });
test('distances et côtés', () => { assert.ok(Math.abs(distance([43.4832, -1.5586], [41.4036, 2.1744]) - 384000) < 3000); assert.equal(cote(-40), 'un peu à gauche'); assert.equal(cote(90), 'à ta droite'); assert.equal(cote(170), 'derrière toi'); });
