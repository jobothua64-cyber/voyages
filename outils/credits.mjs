#!/usr/bin/env node
// Auteur et licence de chaque photo, relevés sur Wikimedia Commons : node outils/credits.mjs <ville>
// (il faut l'accès à commons.wikimedia.org). Écrit villes/<ville>/credits.json et signale les photos à remplacer.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const nu = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export function lireReponse(j) { const r = {}; for (const p of Object.values(j.query?.pages || {})) { const m = p.imageinfo?.[0]?.extmetadata, n = p.title.replace(/^File:/, ''); r[n] = m ? { auteur: nu(m.Artist?.value) || null, licence: nu(m.LicenseShortName?.value) || null, page: p.imageinfo[0].descriptionurl } : null; } return r; }
// Commons dit « trop vite » par un 429 : on attend le temps demandé, cinq fois au plus
export async function demander(u, { f = fetch, attendre = s => new Promise(r => setTimeout(r, s * 1000)) } = {}) { for (let i = 0; ; i++) { const r = await f(u, { headers: { 'user-agent': 'voyages/1 (https://github.com/jobothua64-cyber/voyages ; projet personnel)' } }); if ((r.status !== 429 && r.status < 500) || i === 5) return r; await attendre(Math.min(+(r.headers.get('retry-after') || 0) || 5 * 2 ** i, 60)); } }
export const libre = l => !!l && /^(cc0|cc[ -]by|public domain|pd|domaine public|gfdl|fal|attribution$)/i.test(l) && !/\b(nc|nd)\b/i.test(l);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = new URL(`../villes/${process.argv[2]}/`, import.meta.url), N = [...new Set(JSON.parse(readFileSync(new URL('lieux.json', d), 'utf8')).flatMap(l => (l.photos || []).map(p => p.commons)).filter(Boolean))], f = new URL('credits.json', d), C = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}, reste = N.filter(n => !C[n]);
  for (let i = 0; i < reste.length; i += 40) { const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'extmetadata|url', titles: reste.slice(i, i + 40).map(n => 'File:' + n).join('|') }), r = await demander(u); if (!r.ok) { console.error('Commons ne répond pas :', r.status); process.exit(1); } Object.assign(C, lireReponse(await r.json())); }
  writeFileSync(f, JSON.stringify(C, null, 1) + '\n'); const mal = N.filter(n => !libre(C[n]?.licence)); console.log(`${N.length} photos, ${N.length - mal.length} libres.`); if (mal.length) console.log('À remplacer ou à regarder :\n- ' + mal.join('\n- '));
}
