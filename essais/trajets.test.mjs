import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creerTrajets } from '../app/coeur/trajets.js';
const lis = p => JSON.parse(readFileSync(new URL('../villes/barcelone/' + p, import.meta.url), 'utf8'));
const T = creerTrajets(lis('rues.json'), lis('metro.json')), P = Object.fromEntries(lis('lieux.json').map(l => [l.id, l]));
const REF = { sp: 1206, bg: 54 };
const va = (a, b) => T.options(P[a].pos, P[b].pos, { montee: P[b].montee && !P[a].montee });
// valeurs relevées dans l'ancienne page le 30 décembre 2026 (300 trajets sur 300 identiques ce jour-là)
test('à pied par les vraies rues, jamais en ligne droite', () => { const o = va('sagrada', 'santpau')[0]; assert.equal(o.mode, 'pied'); assert.equal(Math.round(o.marche), REF.sp); assert.ok(o.etapes[0].trace.length > 5); });
test('en métro : ligne, direction, montée, descente', () => { const o = va('barceloneta', 'guell').find(x => x.mode === 'metro'), l = o.etapes.filter(e => e.code); assert.ok(l.length >= 1); assert.ok(l.every(e => e.direction && e.monter && e.descendre && e.arrets > 0)); assert.equal(Math.round(o.minutes), REF.bg); });
test('le même point : aucun trajet', () => assert.deepEqual(T.options(P.sagrada.pos, P.sagrada.pos), []));
test('tous les lieux de la carte sont atteignables à pied', () => { const v = T.autourDe(P.catalunya.pos), n = Object.values(P).filter(l => l.pos && T.dedans(l.pos)), ko = n.filter(l => !(v(l.pos) < 400)); assert.deepEqual(ko.map(l => l.id), []); assert.ok(n.length > 180); });
