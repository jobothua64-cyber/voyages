// Le tri de chacun, case par case.
// Une case = une info sur un lieu (ou une étape), pour une personne : [valeur, heure, téléphone].
// Fusionner deux copies ne perd jamais une case : la plus récente gagne, case par case, jamais tout le carnet.
export const FORMAT = 1;
export const STATUTS = {
  trier: 'À trier', voir: 'À voir', absolu: 'Absolument', non: 'Pas pour nous', vu: 'Déjà vu', revoir: 'À revoir'
};
export const RAISONS = { gout: 'Pas pour nous', temps: 'Pas eu le temps', ferme: 'Fermé', loin: 'Trop loin' };
export const CACHES = new Set(['non', 'vu']); // quittent la carte, restent dans leur case

export const vide = nom => ({ format: FORMAT, nom, cases: {} });
export const cle = (objet, qui, info) => `${objet}|${qui}|${info}`;

const txt = v => JSON.stringify(v ?? null);
export function gagnante(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a[1] !== b[1]) return a[1] > b[1] ? a : b;
  if (a[2] !== b[2]) return String(a[2]) > String(b[2]) ? a : b;
  return txt(a[0]) >= txt(b[0]) ? a : b;
}
export function fusion(a, b) {
  const cases = { ...a.cases };
  for (const [k, v] of Object.entries(b.cases)) cases[k] = gagnante(cases[k], v);
  return { format: FORMAT, nom: a.nom || b.nom, cases };
}
// Écrire une case. L'heure avance toujours : un téléphone mal réglé ne bloque pas les gestes suivants.
export function ecrire(doc, k, valeur, { t = Date.now(), tel }) {
  if (!tel) throw new Error('téléphone inconnu');
  const avant = doc.cases[k];
  const h = Math.max(Math.round(t), avant ? avant[1] + 1 : 0);
  return { ...doc, cases: { ...doc.cases, [k]: [valeur, h, tel] } };
}
export const lire = (doc, objet, qui, info, defaut = null) => {
  const c = doc.cases[cle(objet, qui, info)];
  return c && c[0] !== null && c[0] !== undefined ? c[0] : defaut;
};
export const statut = (doc, lieu, qui) => lire(doc, lieu, qui, 'statut', 'trier');
export function changerStatut(doc, lieu, qui, s, o) {
  if (!(s in STATUTS)) throw new Error('statut inconnu : ' + s);
  return ecrire(doc, cle(lieu, qui, 'statut'), s, o);
}
// À deux : chacun garde son avis. Le couple voit un résumé, jamais une décision prise à sa place.
export function aDeux(doc, lieu, gens) {
  const avis = gens.map(q => statut(doc, lieu, q)), v = new Set(avis);
  return { avis, accord: v.size === 1, veto: v.has('non') && v.size > 1, envie: avis.every(s => s === 'voir' || s === 'absolu' || s === 'revoir') };
}
// Une case par ligne, triées : l'historique se lit ligne à ligne.
export function enTexte(doc) {
  const l = Object.keys(doc.cases).sort().map(k => `${JSON.stringify(k)}:${JSON.stringify(doc.cases[k])}`);
  return `{"format":${FORMAT},"nom":${JSON.stringify(doc.nom)},"cases":{\n${l.join(',\n')}\n}}\n`;
}
export function depuisTexte(s) {
  const d = JSON.parse(s);
  if (!d || d.format !== FORMAT || typeof d.cases !== 'object') throw new Error('fichier de tri illisible');
  for (const [k, c] of Object.entries(d.cases)) if (!Array.isArray(c) || c.length !== 3 || !Number.isFinite(c[1])) throw new Error('case abîmée : ' + k);
  return d;
}
// Un fichier coupé ou abîmé : on sauve toutes les lignes encore lisibles.
export function sauver(s, nom) {
  const d = vide(nom);
  for (const l of String(s).split('\n')) { const m = /^("(?:[^"\\]|\\.)+"):(\[.*\]),?$/.exec(l.trim()); if (!m) continue; try { const c = JSON.parse(m[2]); if (c.length === 3 && Number.isFinite(c[1])) d.cases[JSON.parse(m[1])] = c; } catch { /* ligne perdue */ } }
  return d;
}
export const pareil = (a, b) => {
  const x = Object.keys(a.cases), y = Object.keys(b.cases);
  return x.length === y.length && x.every(k => b.cases[k] && txt(a.cases[k]) === txt(b.cases[k]));
};
export const differences = (a, b) => [...new Set([...Object.keys(a.cases), ...Object.keys(b.cases)])].filter(k => txt(a.cases[k]) !== txt(b.cases[k]));
// Revenir à une ancienne copie est un geste comme un autre : il s'annule aussi.
export function revenirA(doc, ancien, o) {
  let d = doc;
  for (const k of differences(doc, ancien)) {
    const v = ancien.cases[k] ? ancien.cases[k][0] : null;
    if (txt(doc.cases[k]?.[0]) !== txt(v)) d = ecrire(d, k, v, o);
  }
  return d;
}
