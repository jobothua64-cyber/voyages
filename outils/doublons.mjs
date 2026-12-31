#!/usr/bin/env node
// Repère les lieux déjà connus avant d'en ajouter : node outils/doublons.mjs <ville> [fichier de nouveaux lieux]
// Compare le nom (sans accents, sans articles, dans l'ordre qu'on veut) et la distance.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { distance } from '../app/coeur/viseur.js';
const VIDES = new Set('le la les l el els las los de del des du d da do dos di della i y et and the a al au aux en sur bar cafe restaurant restaurante museu museo musee museum casa placa plaza place piazza carrer calle rue via mercat mercado marche parc parque parco jardi jardins jardin jardines mirador belvedere'.split(' '));
export const mots = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
export const coeur = s => { const m = mots(s), f = m.filter(x => !VIDES.has(x)); return f.length ? f : m; };
const proches = (a, b) => { if (a === b) return true; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, k = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++k > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } } return true; };
export function ressemble(a, b) { const x = coeur(a), y = coeur(b), c = x.filter(m => y.some(n => proches(m, n))).length; return c / Math.min(x.length, y.length); }
export function doublons(nouveaux, connus) {
  const r = [];
  for (const n of nouveaux) for (const c of connus) {
    if (n === c) continue; const s = Math.max(ressemble(n.nom, c.nom), ...(c.aussi || []).map(a => ressemble(n.nom, a))), d = n.pos && c.pos ? distance(n.pos, c.pos) : null;
    if (s === 1 && (d === null || d < 400)) r.push({ n: n.nom, c: c.nom, id: c.id, sur: d !== null && d < 80 ? 'sûr' : 'à regarder', d });
    else if (d !== null && d < 25 && s >= .5) r.push({ n: n.nom, c: c.nom, id: c.id, sur: 'à regarder', d });
  }
  return r;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = new URL(`../villes/${process.argv[2]}/`, import.meta.url), lis = u => existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) : [], L = lis(new URL('lieux.json', d)), N = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : lis(new URL('reperes.json', d)), R = doublons(N, L);
  console.log(`${N.length} nouveaux, ${L.length} déjà là, ${R.length} doublon(s) possible(s).`); for (const x of R) console.log(`- « ${x.n} » = « ${x.c} » (${x.id}) ? ${x.sur}${x.d === null ? '' : ', à ' + Math.round(x.d) + ' m'}`);
}
