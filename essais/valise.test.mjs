import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANCHE, Valise } from '../app/service/valise.js';
const coffre = () => { const m = new Map(); return { m, lire: async k => structuredClone(m.get(k)), ranger: async (k, v) => { m.set(k, structuredClone(v)); }, jeter: async k => { m.delete(k); } }; };
const fichier = (n, g = 1) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = (i * 31 + (i >> 11) * g) & 255; return b; };
function reseau(b, { coupe = Infinity, entier = false } = {}) { let n = 0; const f = async (u, { headers }) => { if (++n > coupe) throw new TypeError('Load failed'); if (entier) return new Response(b, { status: 200 }); const [, a, z] = /bytes=(\d+)-(\d+)/.exec(headers.Range).map(Number), fin = Math.min(z, b.length - 1); return new Response(b.slice(a, fin + 1), { status: 206, headers: { 'content-range': `bytes ${a}-${fin}/${b.length}` } }); }; f.n = () => n; return f; }
const pareil = async (v, b) => { for (const [o, l] of [[0, 100], [TRANCHE - 50, 100], [TRANCHE * 2 - 1, TRANCHE + 2], [b.length - 10, 50]]) assert.deepEqual(new Uint8Array(await v.octets('v', o, l)), b.slice(o, o + l)); };
const G = Math.round(TRANCHE * 3.4);
test('une ville de 7 Mo ressort octet pour octet', async () => { const b = fichier(G), c = coffre(), v = new Valise({ coffre: c, fetch: reseau(b) }), p = []; await v.remplir('v', 'x', { progres: (a, t) => p.push(a / t) }); assert.equal(p.at(-1), 1); assert.equal(p.length, 4); await pareil(v, b); });
test('réseau coupé au milieu : on reprend sans retélécharger', async () => {
  const b = fichier(G), c = coffre(); await assert.rejects(new Valise({ coffre: c, fetch: reseau(b, { coupe: 2 }) }).remplir('v', 'x'));
  const f = reseau(b), v = new Valise({ coffre: c, fetch: f }); assert.equal(await v.complete('v'), false); await v.remplir('v', 'x'); assert.equal(f.n(), 2); await pareil(v, b);
});
test('nouvelle version : l’ancienne sert jusqu’à ce que la nouvelle soit complète', async () => {
  const a = fichier(G, 1), b = fichier(G + 5000, 7), c = coffre(); await new Valise({ coffre: c, fetch: reseau(a) }).remplir('v', 'x', { version: 'A' });
  await assert.rejects(new Valise({ coffre: c, fetch: reseau(b, { coupe: 1 }) }).remplir('v', 'y', { version: 'B' })); await pareil(new Valise({ coffre: c }), a);
  await new Valise({ coffre: c, fetch: reseau(b) }).remplir('v', 'y', { version: 'B' }); await pareil(new Valise({ coffre: c }), b); assert.ok(![...c.m.keys()].some(k => k.includes('/A/')), 'place de l’ancienne rendue');
});
test('hébergeur sans morceaux, puis tout jeter', async () => { const b = fichier(G), c = coffre(), v = new Valise({ coffre: c, fetch: reseau(b, { entier: true }) }); await v.remplir('v', 'x'); await pareil(v, b); await v.vider('v'); assert.equal(c.m.size, 0); });
