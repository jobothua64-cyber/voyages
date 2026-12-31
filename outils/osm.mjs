#!/usr/bin/env node
// Relève autour d'une ville ce qui sert dans la rue : toilettes, eau, pharmacies, distributeurs, consignes, bancs couverts.
// node outils/osm.mjs <ville>          (il faut l'accès à overpass-api.de : robot GitHub, ou site autorisé dans Claude)
// Écrit villes/<ville>/pratique.json. Données © contributeurs OpenStreetMap, ODbL.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const GENRES = { toilettes: '["amenity"="toilets"]', eau: '["amenity"="drinking_water"]', pharmacie: '["amenity"="pharmacy"]', distributeur: '["amenity"="atm"]', consigne: '["amenity"="luggage_locker"]', bagages: '["shop"="luggage_storage"]' };
export const requete = ([o, s, e, n]) => `[out:json][timeout:120];(${Object.values(GENRES).map(g => `nwr${g}(${s},${o},${n},${e});`).join('')});out tags center;`;
export function ranger(json, vu) {
  const g = t => t.amenity === 'toilets' ? 'toilettes' : t.amenity === 'drinking_water' ? 'eau' : t.amenity === 'pharmacy' ? 'pharmacie' : t.amenity === 'atm' ? 'distributeur' : 'consigne', r = [];
  for (const x of json.elements || []) { const t = x.tags || {}, la = x.lat ?? x.center?.lat, lo = x.lon ?? x.center?.lon; if (la === undefined || ['private', 'no', 'customers'].includes(t.access)) continue; r.push({ genre: g(t), pos: [+la.toFixed(5), +lo.toFixed(5)], nom: t.name, payant: t.fee === 'yes' || undefined, gratuit: t.fee === 'no' || undefined, fauteuil: t.wheelchair === 'yes' || undefined, heures: t.opening_hours }); }
  return { source: '© contributeurs OpenStreetMap, ODbL', vu, points: r.sort((a, b) => a.genre.localeCompare(b.genre) || a.pos[0] - b.pos[0]) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const V = JSON.parse(readFileSync(new URL('../villes/index.json', import.meta.url), 'utf8')).find(v => v.id === process.argv[2]); if (!V) { console.error('Ville inconnue dans villes/index.json'); process.exit(1); }
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'user-agent': 'voyages (projet personnel)' }, body: new URLSearchParams({ data: requete(V.cadre) }) }); if (!r.ok) { console.error('Overpass ne répond pas :', r.status); process.exit(1); }
  const d = ranger(await r.json(), new Date().toISOString().slice(0, 10)); if (!d.points.length) { console.error('Aucun point trouvé, je n’écris rien.'); process.exit(1); }
  writeFileSync(new URL(`../villes/${V.id}/pratique.json`, import.meta.url), JSON.stringify(d).replace(/\{"genre"/g, '\n{"genre"') + '\n'); console.log(d.points.length + ' points pour ' + V.nom);
}
