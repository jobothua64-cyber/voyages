import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changerStatut, ecrire, cle, revenirA, vide } from '../app/coeur/tri.js';
import { cherche, comptes, dernierReleve, ecrisHeures, etat, parDistance, quiFermeQuand, resume, semaine, surLaCarte } from '../app/coeur/liste.js';
const L = JSON.parse(readFileSync(new URL('../villes/barcelone/lieux.json', import.meta.url), 'utf8')), F = 'Europe/Madrid';
const tri = o => Object.entries(o).reduce((d, [l, s]) => changerStatut(d, l, 'j', s, { t: 1, tel: 'x' }), vide('Barcelone'));

test('rien ne se perd à l’affichage : montrés + éteints + sans position + rangés = tous', () => {
  const d = tri({ sagrada: 'vu', santpau: 'non', vicens: 'voir', bunkers: 'absolu' });
  for (const o of [{}, { ranges: true }, { masques: new Set(['trier']) }, { masques: new Set(['trier', 'vu']), ranges: true }]) { const r = surLaCarte(L, d, 'j', o); assert.equal(r.montres.length + r.caches.length + r.sansPosition.length + r.range.length, L.length); }
  const r = surLaCarte(L, d, 'j'); assert.equal(r.range.length, 2); assert.equal(r.sansPosition.length, 2); assert.ok(!r.montres.some(l => l.id === 'sagrada'));
  const n = comptes(L, d, 'j'); assert.equal(Object.values(n).reduce((a, b) => a + b), L.length); assert.equal(n.vu, 1);
});
test('chacun son avis : le tri de l’un ne cache rien à l’autre', () => { const d = tri({ sagrada: 'vu' }); assert.equal(surLaCarte(L, d, 'p').range.length, 0); });
test('avril 2027 : aucun lieu n’est dit ouvert sans contrôle', () => {
  for (const h of ['T09:00:00Z', 'T13:00:00Z', 'T21:30:00Z']) { const r = quiFermeQuand(L, new Date('2027-04-14' + h), F); assert.equal(r.ouvert.length, 0); assert.equal(r.plustard.length, 0); assert.ok(r.libre.every(x => x.l.horaires.type === 'dehors')); assert.equal(Object.values(r).flat().length, L.length); }
});
test('ce qui ferme quand, le 30 décembre à 16 h 20 : le premier qui ferme en haut', () => {
  const r = quiFermeQuand(L, new Date('2026-12-30T15:20:00Z'), F); assert.ok(r.ouvert.length > 20);
  for (let i = 1; i < r.ouvert.length; i++) assert.ok((r.ouvert[i - 1].e.reste ?? 1e9) <= (r.ouvert[i].e.reste ?? 1e9));
  assert.ok(r.ouvert.some(x => x.l.id === 'santpau' && x.e.jusqua === 1020)); assert.ok(r.plustard.some(x => x.l.id === 'llums'));
});
test('un lieu fermé pour toujours n’est jamais ouvert', () => assert.equal(etat({ etat: { ouvert: false }, horaires: { type: 'dehors' } }, new Date(), F).ouvert, false));
test('un « fermé » vieux de plus de 45 jours est à revérifier', () => { const l = { etat: { ouvert: false, vu: '2026-12-28' }, horaires: { type: 'dehors' } }; assert.equal(etat(l, new Date('2027-01-05'), F).confiance, 'vérifié'); assert.equal(etat(l, new Date('2028-06-01'), F).confiance, 'à revérifier'); });
test('dernier relevé, heures et semaine', () => {
  const h = { type: 'heures', vu: '2026-12-28', exceptions: [{ date: '2026-12-28', h: ['10:00-02:30'] }, { date: '2026-12-29', h: ['19:00-?'] }, { date: '2026-12-30', h: [] }] };
  assert.equal(dernierReleve(h).date, '2026-12-29'); assert.equal(ecrisHeures(['10:00-02:30']), '10 h à 2 h 30'); assert.equal(ecrisHeures(['19:00-?']), 'dès 19 h'); assert.equal(dernierReleve({ type: 'dehors' }), null);
  const s = semaine(h, new Date('2026-12-29T11:00:00Z'), F); assert.deepEqual(s.map(x => x.h), [['19:00-?'], [], null, null, null, null, null]);
});
test('le plus près d’abord, l’inconnu à la fin, la priorité départage', () => {
  const d = tri({ vicens: 'absolu' }), r = parDistance(L, d, 'j', l => l.id === 'born' ? 3 : null); assert.equal(r[0].l.id, 'born'); assert.equal(r[1].l.id, 'vicens');
});
test('avant de revenir à une copie, on lit ce qui va changer, et seulement ça', () => {
  const a = tri({ sagrada: 'vu', santpau: 'voir' }); let b = changerStatut(a, 'sagrada', 'j', 'voir', { t: 9, tel: 'x' }); b = ecrire(b, cle('santpau', 'j', 'raison'), 'temps', { t: 9, tel: 'x' }); b = changerStatut(b, 'santpau', 'j', 'voir', { t: 9, tel: 'x' });
  const r = resume(b, a, new Map(L.map(l => [l.id, l.nom]))); assert.deepEqual(r.statuts, [{ id: 'sagrada', nom: 'Sagrada Família', de: 'À voir', vers: 'Déjà vu' }]); assert.equal(r.autres, 1);
  const c = revenirA(b, a, { t: 10, tel: 'x' }); assert.equal(resume(c, a, new Map()).statuts.length, 0); assert.equal(resume(revenirA(c, b, { t: 11, tel: 'x' }), b, new Map()).statuts.length, 0);
});
test('chercher sans accents', () => { assert.ok(cherche(L, 'familia sagrada').some(l => l.id === 'sagrada')); assert.equal(cherche(L, '').length, L.length); });
