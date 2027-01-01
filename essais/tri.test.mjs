import test from 'node:test';
import assert from 'node:assert/strict';
import { aDeux, changerStatut, cle, depuisTexte, ecrire, enTexte, fusion, gagnante, pareil, revenirA, statut, vide } from '../app/coeur/tri.js';
import { Depot } from '../app/service/depot.js';
import { FauxGitHub } from './faux-github.mjs';

const alea = g => () => (g = (g * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const tel = (gh, id, r = {}) => {
  const t = gh.telephone(); let s = null;
  const d = new Depot({ proprio: 'x', depot: 'y', chemin: 'tri/barcelone.json', nom: 'barcelone', memoire: { lire: () => s, ecrire: x => { s = x; } }, cleGitHub: () => 'cle', fetch: t.fetch, attendre: () => new Promise(r => setTimeout(r, 1)), ...r });
  return { id, t, d, geste: (lieu, qui, v, h) => d.changer(x => changerStatut(x, lieu, qui, v, { t: h, tel: id })) };
};

test('fusion : même résultat dans tous les sens, et refaire ne change rien', () => {
  const r = alea(7), S = ['voir', 'vu', 'non', 'absolu', 'revoir'];
  const doc = id => { let d = vide('v'); for (let i = 0; i < 60; i++) d = ecrire(d, cle('l' + Math.floor(r() * 12), r() < 0.5 ? 'j' : 'p', r() < 0.8 ? 'statut' : 'note'), S[Math.floor(r() * 5)], { t: Math.floor(r() * 50), tel: id }); return d; };
  for (let i = 0; i < 200; i++) {
    const a = doc('a'), b = doc('b'), c = doc('c');
    assert.ok(pareil(fusion(a, b), fusion(b, a)));
    assert.ok(pareil(fusion(fusion(a, b), c), fusion(a, fusion(b, c))));
    assert.ok(pareil(fusion(a, a), a));
    assert.ok(pareil(depuisTexte(enTexte(a)), a));
  }
});

test('le cas du 30 décembre : un téléphone sans réseau, rien ne se perd', async () => {
  const gh = new FauxGitHub(), A = tel(gh, 'A'), B = tel(gh, 'B');
  A.geste('miro', 'j', 'vu', 1); await A.d.synchroniser(); await B.d.synchroniser();
  B.t.reseau = false;
  A.geste('picasso', 'j', 'vu', 2); await A.d.synchroniser();
  B.geste('vicens', 'j', 'vu', 3); assert.equal((await B.d.synchroniser()).etat, 'hors ligne');
  B.t.reseau = true; await B.d.synchroniser(); await A.d.synchroniser();
  for (const x of [A, B]) for (const l of ['miro', 'picasso', 'vicens']) assert.equal(statut(x.d.local(), l, 'j'), 'vu');
});

test('3 téléphones, 3 000 gestes, réseau qui coupe : zéro geste perdu', async () => {
  const r = alea(42), gh = new FauxGitHub({ retard: 2, alea: r }), T = [tel(gh, 'A'), tel(gh, 'B'), tel(gh, 'C')], S = ['voir', 'vu', 'non', 'absolu', 'revoir', 'trier'];
  const juge = {}; let ancien = { t: 0, etat: {} }, vieux = T.map(() => ({ t: 0, etat: {} })), H = 1000; const courses = [];
  for (let i = 0; i < 3000; i++) {
    const n = Math.floor(r() * 3), x = T[n], lieu = 'l' + Math.floor(r() * 60), qui = r() < 0.5 ? 'j' : 'p', v = S[Math.floor(r() * 6)]; H += 1 + Math.floor(r() * 5);
    if (r() < 0.02) x.t.reseau = !x.t.reseau;
    x.geste(lieu, qui, v, H); const k = cle(lieu, qui, 'statut'); juge[k] = gagnante(juge[k], x.d.local().cases[k]);
    // l'ancienne méthode, pour comparer : tout le carnet, le dernier qui parle gagne
    vieux[n].etat = { ...vieux[n].etat, [k]: v }; vieux[n].t = H;
    if (x.t.reseau) { if (vieux[n].t > ancien.t) ancien = { t: vieux[n].t, etat: { ...vieux[n].etat } }; else vieux[n] = { t: ancien.t, etat: { ...ancien.etat } }; }
    if (r() < 0.25) courses.push(x.d.synchroniser());
    if (r() < 0.1) await new Promise(s => setTimeout(s, 1));
  }
  await Promise.all(courses); T.forEach(x => { x.t.reseau = true; });
  for (let i = 0; i < 4; i++) for (const x of T) await x.d.synchroniser();
  for (const x of T) for (const [k, c] of Object.entries(juge)) assert.deepEqual(x.d.local().cases[k], c, k);
  assert.ok(pareil(T[0].d.local(), T[1].d.local()) && pareil(T[1].d.local(), T[2].d.local()));
  const perdus = Object.entries(juge).filter(([k, c]) => ancien.etat[k] !== c[0]).length;
  console.log(`   ${Object.keys(juge).length} cases suivies, ${gh.ecrits} enregistrements, ${gh.refus} vieilles copies refusées puis fusionnées. Perdu : 0. Avec l'ancienne méthode : ${perdus}.`);
  assert.ok(perdus > 0);
});

test('copies de secours : on revient en arrière, et ce retour s’annule aussi', async () => {
  const gh = new FauxGitHub(), A = tel(gh, 'A');
  A.geste('a', 'j', 'voir', 1); await A.d.synchroniser(); A.geste('a', 'j', 'non', 2); A.geste('b', 'j', 'vu', 3); await A.d.synchroniser();
  const c = await A.d.copies(); assert.equal(c.length, 2);
  const avant = A.d.local(), vieux = (await A.d.distant(c[1].id)).doc;
  A.d.changer(d => revenirA(d, vieux, { t: 10, tel: 'A' }));
  assert.equal(statut(A.d.local(), 'a', 'j'), 'voir'); assert.equal(statut(A.d.local(), 'b', 'j'), 'trier');
  A.d.changer(d => revenirA(d, avant, { t: 11, tel: 'A' }));
  assert.equal(statut(A.d.local(), 'a', 'j'), 'non'); assert.equal(statut(A.d.local(), 'b', 'j'), 'vu');
});

test('un téléphone qui a la mauvaise heure ne bloque pas les gestes suivants', () => {
  let d = changerStatut(vide('v'), 'a', 'j', 'non', { t: 9e12, tel: 'B' });
  d = changerStatut(d, 'a', 'j', 'voir', { t: 1000, tel: 'A' });
  assert.equal(statut(d, 'a', 'j'), 'voir');
});

test('clé GitHub refusée : on le dit, et le téléphone garde tout', async () => {
  let s = null; const d = new Depot({ proprio: 'x', depot: 'y', chemin: 'c', nom: 'v', memoire: { lire: () => s, ecrire: x => { s = x; } }, cleGitHub: () => 'fausse', fetch: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  d.changer(x => changerStatut(x, 'a', 'j', 'vu', { tel: 'A' }));
  assert.equal((await d.synchroniser()).etat, 'clé refusée'); assert.equal(statut(d.local(), 'a', 'j'), 'vu');
});

test('à deux : chacun garde son avis', () => {
  let d = changerStatut(vide('v'), 'a', 'j', 'absolu', { t: 1, tel: 'A' }); d = changerStatut(d, 'a', 'p', 'non', { t: 1, tel: 'B' });
  assert.deepEqual(aDeux(d, 'a', ['j', 'p']), { avis: ['absolu', 'non'], accord: false, veto: true, envie: false });
});

const reponse = (status, corps = {}, tete = {}) => ({ ok: status < 300, status, headers: new Headers(tete), json: async () => corps });
const unDepot = (f, texte = null) => { const m = { t: texte, cote: null, lire: () => m.t, ecrire: x => { m.t = x; }, deCote: x => { m.cote = x; } }; return [new Depot({ proprio: 'x', depot: 'y', chemin: 'tri/v.json', nom: 'V', memoire: m, cleGitHub: () => 'k', fetch: f, attendre: async () => {} }), m]; };
test('chaque panne a son nom, et le téléphone garde le geste', async () => {
  for (const [r, etat] of [[reponse(401), 'clé refusée'], [reponse(403), 'accès refusé'], [reponse(403, {}, { 'retry-after': '60' }), 'plus tard'], [reponse(429, {}, { 'x-ratelimit-remaining': '0' }), 'plus tard'], [reponse(502), 'hors ligne']]) {
    const [d, m] = unDepot(async () => r); d.changer(x => changerStatut(x, 'a', 'j', 'voir', { tel: 't1' })); assert.equal((await d.synchroniser()).etat, etat); assert.match(m.t, /"voir"/);
  }
  const [d] = unDepot(async (u, o) => reponse(404)); d.changer(x => changerStatut(x, 'a', 'j', 'voir', { tel: 't1' })); assert.equal((await d.synchroniser()).etat, 'coffre introuvable');
});
test('copie en ligne abîmée : on ne l’écrase pas', async () => {
  let ecrit = 0; const [d] = unDepot(async (u, o = {}) => { if (o.method === 'PUT') { ecrit++; return reponse(200); } return reponse(200, { sha: 's', content: btoa('n importe quoi') }); });
  d.changer(x => changerStatut(x, 'a', 'j', 'voir', { tel: 't1' })); assert.equal((await d.synchroniser()).etat, 'copie abîmée'); assert.equal(ecrit, 0);
});
test('mémoire du téléphone abîmée : mise de côté, et l’appli repart', () => { const [d, m] = unDepot(async () => reponse(500), '{"cassé'); assert.deepEqual(d.local().cases, {}); assert.equal(m.cote, '{"cassé'); });

test('clé collée : coffre invisible, lecture seule ou bonne, on le sait tout de suite', async () => {
  const gh = new FauxGitHub(), A = tel(gh, 'A'); assert.deepEqual(await A.d.verifier(), { ok: false, etat: 'coffre introuvable' });
  A.geste('a', 'j', 'vu', 1); await A.d.synchroniser(); gh.lectureSeule = true; assert.deepEqual(await A.d.verifier(), { ok: false, etat: 'lecture seule' });
  gh.lectureSeule = false; const n = gh.ecrits; assert.deepEqual(await A.d.verifier(), { ok: true, etat: 'à jour' }); assert.equal(gh.ecrits, n);
  A.t.reseau = false; assert.equal((await A.d.verifier()).etat, 'hors ligne');
});
