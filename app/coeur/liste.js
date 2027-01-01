// Ranger les lieux pour les montrer : par statut, par distance, par heure de fermeture. Calcul pur.
// Règle : ce qui n'est pas affiché est toujours compté. Un lieu ne disparaît jamais sans qu'un nombre le dise.
import { CACHES, STATUTS, differences, statut } from './tri.js';
import { FRAIS, etatA, creneaux, heure, local, minutes } from './horaires.js';

export function comptes(lieux, doc, qui) {
  const n = Object.fromEntries(Object.keys(STATUTS).map(s => [s, 0]));
  for (const l of lieux) n[statut(doc, l.id, qui)]++;
  return n;
}
// masques : les statuts que la personne a éteints elle-même sur la carte ; ranges : elle a demandé à voir les lieux rangés
export function surLaCarte(lieux, doc, qui, { masques = new Set(), ranges = false } = {}) {
  const montres = [], caches = [], sansPosition = [], range = [];
  for (const l of lieux) {
    const s = statut(doc, l.id, qui);
    if (CACHES.has(s) && !ranges) range.push(l); else if (masques.has(s)) caches.push(l); else if (!l.pos) sansPosition.push(l); else montres.push(l);
  }
  return { montres, caches, sansPosition, range };
}
const ORDRE = { absolu: 0, revoir: 1, voir: 2, trier: 3, vu: 4, non: 5 };
// minutesDe(lieu) -> minutes à pied, ou null si on ne sait pas
export function parDistance(lieux, doc, qui, minutesDe = () => null) {
  return lieux.map(l => ({ l, m: minutesDe(l) })).sort((a, b) => (a.m ?? 1e9) - (b.m ?? 1e9) || ORDRE[statut(doc, a.l.id, qui)] - ORDRE[statut(doc, b.l.id, qui)] || (a.l.priorite ?? 9) - (b.l.priorite ?? 9) || a.l.nom.localeCompare(b.l.nom, 'fr'));
}
// « Ce qui ferme quand » : cinq rubriques, toujours dans cet ordre
export const RUBRIQUES = { ouvert: 'Ouvert, le premier qui ferme en haut', plustard: 'Ouvre plus tard', inconnu: 'À revérifier, d’après les derniers relevés', ferme: 'Fermé', libre: 'Dehors, à toute heure' };
export function quiFermeQuand(lieux, date, fuseau) {
  const r = { ouvert: [], plustard: [], libre: [], ferme: [], inconnu: [] };
  for (const l of lieux) {
    const e = etat(l, date, fuseau);
    const k = e.libre ? 'libre' : e.ouvert === null ? 'inconnu' : e.ouvert ? 'ouvert' : e.ouvre !== undefined ? 'plustard' : 'ferme';
    r[k].push({ l, e });
  }
  r.ouvert.sort((a, b) => (a.e.reste ?? 1e9) - (b.e.reste ?? 1e9)); r.plustard.sort((a, b) => a.e.ouvre - b.e.ouvre);
  const fin = x => { const d = dernierReleve(x.l.horaires); return d?.h.length ? fermeture(d.h) : 1e9; }; r.inconnu.sort((a, b) => fin(a) - fin(b));
  return r;
}
const fermeture = h => { const [a, b] = h.at(-1).split('-'); if (b === '?') return 1e8; const x = minutes(b); return x <= minutes(a) ? x + 1440 : x; };
// L'état du lieu passe avant ses horaires : un lieu fermé pour toujours n'est jamais « ouvert ».
export function etat(l, date, fuseau) {
  if (l.etat?.ouvert === false) return { ouvert: false, confiance: l.etat.vu && (date - Date.parse(l.etat.vu)) / 864e5 <= FRAIS ? 'vérifié' : 'à revérifier', texte: l.etat.note || 'Fermé pour le moment' };
  return etatA(l.horaires, date, fuseau);
}
// Le dernier jour relevé où c'était ouvert : un indice, jamais une promesse.
export function dernierReleve(h) {
  const x = (h?.exceptions || []).filter(e => e.h.length).sort((a, b) => a.date < b.date ? 1 : -1)[0];
  return x ? { date: x.date, h: x.h } : null;
}
export const ecrisHeures = h => h.length ? h.map(c => { const [a, b] = c.split('-'); return b === '?' ? `dès ${heure(minutes(a))}` : `${heure(minutes(a))} à ${heure(minutes(b))}`; }).join(', ') : 'fermé';
export const ecrisJour = (j, long = false) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(long ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(new Date(j + 'T12:00:00Z'));
// Les sept jours qui viennent ; h vaut null quand on ne sait pas
export function semaine(horaires, date, fuseau, n = 7) {
  const { jour } = local(date, fuseau);
  return Array.from({ length: n }, (_, i) => { const j = new Date(Date.parse(jour + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10); return { jour: j, h: creneaux(horaires, j)?.h ?? null }; });
}
// Ce que revenir à une copie va changer, en clair, avant de le faire
export function resume(doc, ancien, noms) {
  const nom = v => STATUTS[v] || 'À trier', r = []; let autres = 0;
  for (const k of differences(doc, ancien)) {
    const [id, , info] = k.split('|'), a = doc.cases[k]?.[0] ?? null, b = ancien.cases[k]?.[0] ?? null;
    if (JSON.stringify(a) === JSON.stringify(b)) continue; // seule l'heure change
    if (info === 'statut') { if (nom(a) !== nom(b)) r.push({ id, nom: noms.get(id) || id, de: nom(a), vers: nom(b) }); } else autres++;
  }
  return { statuts: r, autres };
}
export const sansAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
export function cherche(lieux, q) { const m = sansAccent(q).split(/\s+/).filter(Boolean); return m.length ? lieux.filter(l => { const t = sansAccent([l.nom, l.adresse, ...(l.aussi || [])].join(' ')); return m.every(x => t.includes(x)); }) : lieux; }
// Une ancienne copie, vue par une personne : ses cases viennent de la copie, celles des autres restent comme maintenant.
export function copiePour(doc, ancien, qui) {
  const a = k => k.split('|')[1] === qui, prends = (d, f) => Object.entries(d.cases).filter(([k]) => f(k));
  return { ...doc, cases: Object.fromEntries([...prends(doc, k => !a(k)), ...prends(ancien, a)]) };
}
