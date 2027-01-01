#!/usr/bin/env node
// Contrôle tout ce qui est public avant chaque mise à jour : node outils/controle.mjs
// Une erreur arrête la mise à jour. Un manque est compté, pas caché.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
export const TYPES = new Set('insolite secret art a-deux gaudi vue mer parc monument musee architecture quartier manger sucre boire marche boutique soir noel hors-ville parking'.split(' '));
const HEURE = /^([01]\d|2[0-4]):[0-5]\d-(([01]\d|2[0-4]):[0-5]\d|\?)$/, JOUR = /^\d{4}-\d\d-\d\d$/, MJ = /^\d\d-\d\d$/;
const PRIVE = [[/\blogements?\b|\bnotre h[ôo]te\b|airbnb|abritel/i, 'logement'], [/github_pat_\w{10}|gh[pousr]_\w{20}|sk-ant-\w{10}|AIza\w{20}/, 'clé secrète'], [/\b(?:\+33|0033)\s?[67](?:[ .]?\d\d){4}\b|\b0[67](?:[ .]?\d\d){4}\b/, 'téléphone'], [/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){4,7}\b/, 'compte bancaire'], [/\bchez vous\b|\bce soir\b|\bvotre (s[ée]jour|budget|route|h[ôo]tel|programme|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/i, 'texte qui parle de notre voyage'], [/num[ée]ro de r[ée]servation|code de r[ée]servation/i, 'réservation']];
export function lieu(l, V, dossier) {
  const e = [], m = []; const dit = x => e.push(`${l.id || '?'} : ${x}`);
  if (!/^[a-z0-9-]{2,40}$/.test(l.id || '')) dit('numéro mal écrit'); if (!l.nom) dit('sans nom'); if (!l.types?.length) dit('sans type'); for (const t of l.types || []) if (!TYPES.has(t)) dit('type inconnu : ' + t);
  if (l.pos) { const [o, s, est, n] = V.cadre, [la, lo] = l.pos; if (!(la >= s && la <= n && lo >= o && lo <= est)) dit('hors de la ville'); if (!['exacte', 'approchee'].includes(l.precision)) dit('précision de la position absente'); } else m.push('position');
  const h = l.horaires || { type: 'inconnu' }; if (!['heures', 'dehors', 'inconnu'].includes(h.type)) dit('type d’horaires inconnu');
  if (h.type === 'inconnu') m.push('horaires'); if (h.type === 'heures' && !h.regles?.length) m.push('horaires de l’année');
  const creneaux = x => { if (!Array.isArray(x)) return dit('horaires illisibles'); for (const c of x) if (!HEURE.test(c)) dit('heure illisible : ' + c); };
  for (const r of h.regles || []) { creneaux(r.h); if ((r.du && !MJ.test(r.du)) || (r.au && !MJ.test(r.au))) dit('période illisible'); if (r.jours && !/^(lu|ma|me|je|ve|sa|di)(-(lu|ma|me|je|ve|sa|di))?(,(lu|ma|me|je|ve|sa|di)(-(lu|ma|me|je|ve|sa|di))?)*$/.test(r.jours)) dit('jours illisibles : ' + r.jours); }
  for (const x of h.exceptions || []) { if (!JOUR.test(x.date)) dit('date illisible : ' + x.date); creneaux(x.h); }
  if (h.type === 'heures' && !h.vu) dit('horaires sans date de contrôle'); if (h.type === 'heures' && !h.source) m.push('source des horaires');
  if (l.prix?.plein === undefined) m.push('prix'); if (!l.photos?.length) m.push('photo'); for (const p of l.photos || []) { if (!p.commons && !p.credit) dit('photo sans auteur : ' + p.fichier); if (dossier && existsSync(join(dossier, 'photos')) && !existsSync(join(dossier, 'photos', p.fichier))) dit('photo absente : ' + p.fichier); }
  if (!l.quand?.mieux) m.push('meilleure heure'); if (!l.pratique?.entree) m.push('entrée'); if (l.relire) m.push('texte à relire'); return { e, m };
}
export function toutControler(racine) {
  const err = [], bilan = [], C = JSON.parse(readFileSync(join(racine, 'villes/index.json'), 'utf8'));
  for (const V of C) {
    const d = join(racine, 'villes', V.id), f = join(d, 'lieux.json'); if (!existsSync(f)) { err.push(V.id + ' : pas de lieux.json'); continue; }
    const L = JSON.parse(readFileSync(f, 'utf8')), vus = new Set(), manque = {};
    for (const l of L) { if (vus.has(l.id)) err.push(`${V.id}/${l.id} : deux fois`); vus.add(l.id); const r = lieu(l, V, d); err.push(...r.e.map(x => V.id + '/' + x)); r.m.forEach(x => { manque[x] = (manque[x] || 0) + 1; }); for (const b of l.planB || []) if (!L.some(x => x.id === (b.id || b))) err.push(`${V.id}/${l.id} : plan B inconnu`); }
    bilan.push({ ville: V.nom, lieux: L.length, manque });
  }
  const parcours = d => readdirSync(d).flatMap(n => { if (n === '.git' || n === 'node_modules') return []; const p = join(d, n), s = statSync(p); return s.isDirectory() ? parcours(p) : [[p, s.size]]; });
  let total = 0; for (const [p, t] of parcours(racine)) { total += t; const r = relative(racine, p); if (t > 95e6) err.push(r + ' : plus de 95 Mo, GitHub le refusera'); if (/\.(json|m?js|html|css|md|yml|webmanifest|txt)$/.test(p) && !/^(app\/lib|outils\/controle|\.claude|CLAUDE\.md)/.test(r) && !/rues\.json$/.test(r)) { const x = readFileSync(p, 'utf8'); for (const [q, n] of PRIVE) { if (n.startsWith('texte') && !/^villes\/.*\/(lieux|reperes|balades|details|gouter)\.json$/.test(r)) continue; const t2 = x.match(q); if (t2) err.push(`${r} : ${n} (« ${t2[0].slice(0, 12)}… »)`); } } }
  if (total > 900e6) err.push('plus de 900 Mo en tout, GitHub Pages s’arrête à 1 Go'); return { err, bilan, mo: Math.round(total / 1e6) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = toutControler(fileURLToPath(new URL('..', import.meta.url)));
  for (const b of r.bilan) console.log(`${b.ville} : ${b.lieux} lieux. Manque : ${Object.entries(b.manque).sort((a, c) => c[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'rien'}`);
  console.log(`Taille : ${r.mo} Mo sur 1 000.`); if (r.err.length) { console.log(`\n${r.err.length} erreur(s), mise à jour interdite :\n- ` + r.err.slice(0, 40).join('\n- ')); process.exit(1); } console.log('Aucune erreur.');
}
