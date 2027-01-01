import test from 'node:test';
import assert from 'node:assert/strict';
import { FauxGitHub } from './faux-github.mjs';
import { statut } from '../app/coeur/tri.js';
// deux téléphones, chacun sa mémoire
const memoire = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const TRI = l => JSON.stringify({ format: 1, nom: 'Barcelone', cases: Object.fromEntries(Object.entries(l).map(([i, v]) => [`${i}|j|statut`, [v, 1000, 'x']])) });
const avec = l => { const gh = new FauxGitHub(), o = Buffer.from(TRI(l)); const f = { chemin: 'tri/barcelone.json', sha: 'debut', octets: o, message: 'Import', date: new Date().toISOString(), id: 'debut' }; gh.fichiers.set(f.chemin, f); gh.suite.push(f); return gh; };
const { Carnet } = await import('../app/service/carnet.js');
const CLE = 'github_pat_' + 'x'.repeat(30);
function telephone(gh, qui) { const mem = memoire(), t = gh.telephone(), dans = f => { globalThis.localStorage = mem; return f(); }; const c = dans(() => new Carnet({ ville: 'barcelone', nom: 'Barcelone', fetch: t.fetch, delai: 1e7 })); dans(() => { c.qui = qui; }); return { c, t, mem, dans }; }
const fini = c => { clearTimeout(c.timer); c.timer = null; };

const ouvre = async (gh, qui) => { const x = telephone(gh, qui); assert.ok((await x.c.poserCle(CLE)).ok); return x; }, ici = x => { globalThis.localStorage = x.mem; return x.c; };

test('annuler ne défait pas ce que l’autre a envoyé, ni un geste plus récent', async () => {
  const gh = avec({ miro: 'voir' }), A = await ouvre(gh, 'j'), B = await ouvre(gh, 'p'); ici(B).statut('picasso', 'absolu'); await B.c.synchroniser(); fini(B.c);
  const g1 = ici(A).statut('miro', 'vu'); await A.c.synchroniser(); assert.equal(statut(A.c.doc, 'picasso', 'p'), 'absolu');
  assert.equal(A.c.annuler(g1), 1); assert.equal(statut(A.c.doc, 'miro', 'j'), 'voir'); assert.equal(statut(A.c.doc, 'picasso', 'p'), 'absolu');
  const g2 = A.c.statut('miro', 'non'); A.c.note('miro', 'raison', 'loin'); A.c.annuler(g2); assert.equal(statut(A.c.doc, 'miro', 'j'), 'voir'); // annuler l'avis, même après une note
  const g3 = A.c.statut('miro', 'vu'); A.c.statut('miro', 'absolu'); assert.equal(A.c.annuler(g3), 0); assert.equal(statut(A.c.doc, 'miro', 'j'), 'absolu'); fini(A.c);
});
test('revenir à une copie d’hier, puis annuler ce retour ; l’avis de l’autre ne bouge pas', async () => {
  const gh = avec({ miro: 'voir' }), A = await ouvre(gh, 'j'), hier = (await A.c.copies()).at(-1);
  ici(A).statut('miro', 'non', { raison: 'temps' }); A.c.statut('vicens', 'vu'); await A.c.synchroniser();
  const B = await ouvre(gh, 'p'); ici(B).statut('miro', 'absolu'); await B.c.synchroniser(); fini(B.c);
  ici(A); await A.c.synchroniser(); const g = A.c.revenir(await A.c.copie(hier.id));
  assert.equal(statut(A.c.doc, 'miro', 'j'), 'voir'); assert.equal(statut(A.c.doc, 'vicens', 'j'), 'trier'); assert.equal(statut(A.c.doc, 'miro', 'p'), 'absolu');
  A.c.annuler(g); assert.equal(statut(A.c.doc, 'miro', 'j'), 'non'); assert.equal(statut(A.c.doc, 'vicens', 'j'), 'vu'); assert.equal(A.c.depot.local().cases['miro|j|raison'][0], 'temps'); fini(A.c);
});
test('sans clé, on regarde et on ne change rien : un déjà vu ne peut pas revenir', async () => {
  const gh = avec({ haring: 'vu' }), A = telephone(gh, 'j'); assert.equal(A.c.pret, false); assert.throws(() => A.c.statut('haring', 'voir'), { code: 'pas ouvert' }); assert.throws(() => A.c.revenir(JSON.parse(TRI({ haring: 'revoir' }))), { code: 'pas ouvert' });
  assert.ok((await A.c.poserCle(CLE)).ok); assert.equal(statut(A.c.doc, 'haring', 'j'), 'vu'); assert.equal(A.c.pret, true); fini(A.c);
});
test('mémoire abîmée : rien n’est montré comme complet, et le geste pas encore envoyé est sauvé', async () => {
  const gh = avec({ haring: 'vu', miro: 'voir' }), A = await ouvre(gh, 'j'); ici(A).statut('miro', 'absolu'); fini(A.c);
  const t = A.mem.getItem('tri-barcelone'); A.mem.setItem('tri-barcelone', t.slice(0, -4) + '\n#'); const C = new Carnet({ ville: 'barcelone', nom: 'Barcelone', fetch: A.t.fetch, delai: 1e7 });
  assert.equal(C.pret, false); assert.equal(C.incomplet, true); assert.ok(A.mem.getItem('tri-barcelone-abime')); A.t.reseau = false; await C.synchroniser(); assert.equal(C.pret, false);
  A.t.reseau = true; await C.synchroniser(); assert.equal(C.pret, true); assert.equal(statut(C.doc, 'haring', 'j'), 'vu'); assert.equal(statut(C.doc, 'miro', 'j'), 'absolu'); fini(C);
});
test('abîmé pendant que l’appli est ouverte, même mémoire pleine : aucun geste ne passe par-dessus', async () => {
  const gh = avec({ haring: 'vu', miro: 'voir' }), A = await ouvre(gh, 'j'); ici(A); A.t.reseau = false; A.mem.setItem('tri-barcelone', '{"cassé'); const vrai = A.mem.setItem; A.mem.setItem = () => { throw new Error('plein'); };
  assert.throws(() => A.c.statut('miro', 'vu'), { code: 'pas ouvert' }); assert.equal(A.c.pret, false); A.mem.setItem = vrai; A.t.reseau = true; await A.c.synchroniser(); assert.equal(A.c.pret, true); assert.equal(statut(A.c.doc, 'haring', 'j'), 'vu'); fini(A.c);
});
test('une mauvaise clé ne remplace jamais une bonne, même un instant', async () => {
  const gh = avec({ miro: 'vu' }), A = await ouvre(gh, 'j'); ici(A); assert.equal((await A.c.poserCle('bonjour')).etat, 'pas une clé'); assert.equal((await A.c.poserCle('ghp_' + 'x'.repeat(30))).etat, 'pas une clé');
  gh.lectureSeule = true; const p = A.c.poserCle('github_pat_' + 'y'.repeat(30)); assert.equal(localStorage.getItem('cle'), CLE); assert.equal((await p).etat, 'lecture seule'); assert.equal(localStorage.getItem('cle'), CLE); assert.equal(statut(A.c.doc, 'miro', 'j'), 'vu'); fini(A.c);
});
test('sans réseau : le geste reste « en attente », puis part', async () => {
  const gh = avec({ miro: 'voir' }), A = await ouvre(gh, 'j'); ici(A); A.t.reseau = false; A.c.statut('miro', 'vu'); assert.equal((await A.c.synchroniser()).etat, 'hors ligne'); assert.equal(A.c.attente, true);
  A.t.reseau = true; assert.equal((await A.c.synchroniser()).etat, 'à jour'); assert.equal(A.c.attente, false); assert.ok(A.c.garde.quand); fini(A.c);
});
test('un fichier avec un avis inconnu est refusé', async () => { const A = await ouvre(avec({ miro: 'voir' }), 'j'); ici(A); assert.throws(() => A.c.lireExport(TRI({ miro: 'bof' }))); assert.ok(A.c.lireExport(TRI({ miro: 'vu' }))); fini(A.c); });
