// Le chef d'orchestre : charge la ville et le tri, affiche les écrans, suit la position.
import { CACHES, STATUTS, statut } from './coeur/tri.js';
import { comptes, surLaCarte } from './coeur/liste.js';
import { Carnet, reglage } from './service/carnet.js';
import { Valise, coffreIDB } from './service/valise.js';
import { demande, surveille } from './service/version.js';
import { $, bandeau, choisir, el, signe, trait } from './ecrans/outils.js';
import { choixRangement, ecranLieux, liste } from './ecrans/lieux.js';
import { fiche } from './ecrans/fiche.js';
import { ecranCarnet, explique } from './ecrans/carnet.js';
const VILLE = 'barcelone', VERSION_CARTE = '20261231';
const lisJson = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
let touche = false; addEventListener('pointerdown', () => { touche = true; }, { once: true, capture: true });
surveille({ touche: () => touche, prete: () => demande('etat').then(v => { if (!v.figee) bandeau('Nouvelle version prête.', { bouton: 'L’ouvrir', action: () => location.reload(), duree: 0 }); }).catch(() => {}) });

const A = { lieux: [], ville: null, carnet: null, credits: null, rangee: false, ici: null, autour: null, gens: () => reglage.lire('gens'),
  minutes: l => l.pos && A.autour ? A.autour(l.pos) : null };
let carte = null, T = null, ecran = 'carte', rangement = reglage.lire('rangement', 'pres'), groupe = null, titreGroupe = '', sale = false, ouverte = null, veille = null, erreurGps = null;
const V = { ranges: false, masques: new Set(reglage.lire('masques', [])) };
// Tant que le tri n'est pas lu, on ne montre pas des lieux déjà vus comme s'ils étaient à trier.
A.montreTri = () => A.carnet.pret || reglage.lire('sansCle', false) && !A.carnet.aCle;
A.accueil = () => A.carnet.aCle ? [el('h2', {}, 'Ton tri arrive'), el('p', {}, A.carnet.incomplet ? 'La mémoire de ce téléphone était abîmée. J’ai sauvé ce qui se lisait, et le reste revient du coffre dès qu’il y a du réseau.' : 'Il revient du coffre dès qu’il y a du réseau.'), A.carnet.etat && A.carnet.etat !== 'hors ligne' && A.carnet.etat !== 'à jour' && el('p', { class: 'avis' }, explique(A.carnet.etat)), el('button', { class: 'plein large', onclick: () => A.carnet.synchroniser() }, 'Réessayer')]
  : [el('h2', {}, 'Ton tri est dans le coffre'), el('p', {}, 'Ouvre-le une fois avec ta clé : tes lieux reviennent exactement comme avant.'), el('button', { class: 'plein large', onclick: () => A.ecran('carnet') }, 'Ouvrir le coffre'), el('button', { class: 'creux large', onclick: () => { reglage.ecrire('sansCle', true); peins(); } }, `Regarder les ${A.lieux.length} lieux sans mon tri`)];
const montreTri = () => A.montreTri();

// ---- la carte et son volet ----
function peinsCarte() {
  if (ouverte) { sale = true; return; }
  const C = A.carnet, n = comptes(A.lieux, C.doc, C.qui), r = surLaCarte(A.lieux, C.doc, C.qui, V), vus = montreTri() ? r.montres : [], coince = C.etat && C.etat !== 'à jour' && C.etat !== 'hors ligne';
  carte?.lieux(vus.map(lieu => ({ lieu, s: statut(C.doc, lieu.id, C.qui) })));
  const defile = $('haut').querySelector('.legende')?.scrollLeft || 0;
  $('haut').replaceChildren(...!montreTri() ? [] : [el('div', { class: 'rang' }, el('p', { class: 'puce noire' }, `${vus.length} sur la carte`), el('button', { class: 'puce', 'aria-pressed': String(V.ranges), onclick: () => { V.ranges = !V.ranges; peins(); } }, V.ranges ? `Cacher les ${n.vu + n.non} rangés` : `${n.vu + n.non} rangés, les voir`)),
    el('div', { class: 'rang legende', tabindex: '-1', role: 'group', 'aria-label': 'Montrer ou cacher par avis' }, Object.entries(STATUTS).filter(([k]) => V.ranges || !CACHES.has(k)).map(([k, t]) => el('button', { class: 'puce', 'aria-pressed': String(!V.masques.has(k)), 'aria-label': `${t}, ${n[k]} lieux, ${V.masques.has(k) ? 'cachés' : 'montrés'}`, onclick: () => { if (!V.masques.delete(k)) V.masques.add(k); reglage.ecrire('masques', [...V.masques]); peins(); } }, signe(k, 24), `${t} ${n[k]}`)), r.sansPosition.length > 0 && el('button', { class: 'puce', onclick: () => { groupe = r.sansPosition.map(l => l.id); titreGroupe = 'pas encore placés sur la carte'; peins(); } }, `${r.sansPosition.length} pas placés`)),
    coince && el('button', { class: 'puce rouge', onclick: () => A.ecran('carnet') }, 'Pas gardé au coffre : voir')].filter(Boolean)); const lg = $('haut').querySelector('.legende'); if (lg) lg.scrollLeft = defile;
  peinsVolet(r);
}
function peinsVolet(r) {
  const v = $('volet'), plein = v.dataset.haut === 'plein', d = v.querySelector('.liste')?.scrollTop || 0;
  if (!montreTri()) { v.replaceChildren(el('div', { class: 'accueil' }, A.accueil())); return; }
  const lot = groupe ? [...r.montres, ...r.sansPosition].filter(l => groupe.includes(l.id)) : [...r.montres, ...r.sansPosition];
  const loin = A.ici && T && !T.dedans(A.ici);
  v.replaceChildren(el('div', { class: 'poignee' }, el('button', { class: 'tire', 'aria-expanded': String(plein), 'aria-label': plein ? 'Réduire la liste' : 'Agrandir la liste', onclick: () => { v.dataset.haut = plein ? 'bas' : 'plein'; peins(); } }, el('i'))),
    groupe ? el('div', { class: 'rang' }, el('h2', {}, `${lot.length} lieux ${titreGroupe}`), el('button', { class: 'puce', onclick: () => { groupe = null; peins(); } }, 'Fermer')) : choixRangement(rangement, k => { rangement = k; reglage.ecrire('rangement', k); peins(); }),
    el('div', { class: 'liste' }, r.caches.length > 0 && !groupe && el('p', { class: 'avis' }, `${r.caches.length} lieux cachés par les filtres du haut. `, el('button', { class: 'texte-lien', onclick: () => { V.masques.clear(); reglage.ecrire('masques', []); peins(); } }, 'Tout revoir')),
      rangement === 'pres' && !groupe && (loin ? el('p', { class: 'avis' }, `Tu n’es pas à ${A.ville.nom} : pas de minutes à pied. Voici ce que tu veux voir d’abord.`) : !A.ici && el('p', { class: 'avis' }, erreurGps || 'Touche le rond à droite de la carte pour avoir les minutes à pied.')),
      liste(A, lot, groupe ? 'pres' : rangement)));
  v.querySelector('.liste').scrollTop = d;
}
function boutons() {
  const rel = el('button', { class: 'rond', 'aria-pressed': String(!!carte?.relief), 'aria-label': 'Relief', onclick: () => { if (!carte) return; carte.enRelief(!carte.relief); reglage.ecrire('relief', carte.relief); boutons(); } }, '3D');
  $('boutons').replaceChildren(rel, el('button', { class: 'rond', 'aria-label': 'Ma position', onclick: () => { suivre(true); } }, trait('M12 5a7 7 0 1 0 0 14a7 7 0 0 0 0-14M12 1v4M12 19v4M1 12h4M19 12h4')));
}
// ---- où on est ----
let centrer = false;
function suivre(geste) {
  if (geste) { centrer = true; if (A.ici) recentre(); } if (veille !== null) { if (!geste) return; // un geste relance toujours : après une longue pause, l'iPhone oublie parfois de répondre
    navigator.geolocation.clearWatch(veille); veille = null; }
  if (!navigator.geolocation) { erreurGps = 'Ce téléphone ne donne pas sa position.'; peins(); return; }
  if (geste && !A.ici) bandeau('Je cherche où tu es…');
  veille = navigator.geolocation.watchPosition(p => {
    const { latitude: a, longitude: o, accuracy: q } = p.coords, avant = A.ici; erreurGps = null; reglage.ecrire('gps', true); carte?.position(a, o, q);
    const loin = !avant || Math.hypot((a - avant[0]) * 111320, (o - avant[1]) * 83500) > 30; if (loin) { A.ici = [a, o]; calcule(); } if (centrer) recentre();
  }, e => { erreurGps = e.code === 1 ? 'Position refusée. Réglages, Confidentialité, Service de localisation, Safari : mets « Lorsque l’app est active ».' : 'Position introuvable ici. Essaie dehors, puis touche encore le rond.'; if (e.code === 1) reglage.ecrire('gps', false); if (geste) bandeau(erreurGps); peins(); }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
}
function recentre() {
  centrer = false; const [o, s, e, n] = A.ville.cadre, [a, b] = A.ici;
  if (a > s && a < n && b > o && b < e) { carte?.va(A.ici, 15.5, $('volet').offsetHeight - 60); $('bandeau').replaceChildren(); } else bandeau(`Tu n’es pas à ${A.ville.nom} : la carte reste sur la ville.`);
}
function calcule() { A.autour = A.ici && T && T.dedans(A.ici) ? T.autourDe(A.ici) : null; if (ecran !== 'carnet' && !ouverte) peins(); }
// ---- les écrans ----
const E = {};
const ONGLETS = [['carte', 'Carte', 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5a2.500 2.500 0 0 0 0 5'], ['lieux', 'Lieux', 'M4 5h16M4 12h16M4 19h16'], ['carnet', 'Carnet', 'M6 3h13v18H6zM6 3v18M3.500 8H8M3.500 16H8M11 8h5']];
function peins() {
  for (const [k] of ONGLETS) $('ecran-' + k).hidden = k !== ecran;
  $('onglets').replaceChildren(...ONGLETS.map(([k, t, d]) => el('button', { 'aria-current': k === ecran ? 'page' : null, onclick: () => A.ecran(k) }, el('i', {}, trait(d)), t)));
  if (ecran === 'carte') peinsCarte(); else E[ecran]?.peins();
}
A.ecran = k => { if (ouverte) { sale = true; history.back(); } if (k === 'carnet') E.carnet.entre(); ecran = k; peins(); if (k === 'carte') carte?.m.resize(); };
A.ouvrir = (id, { photo = 0, garde = false } = {}) => {
  const l = A.lieux.find(x => x.id === id); if (!l) return; const f = $('fiche'), d = garde ? f.querySelector('.feuille')?.scrollTop || 0 : 0;
  if (!ouverte) history.pushState({ fiche: id }, ''); ouverte = { id, photo }; f.replaceChildren(...fiche(A, l, photo)); f.hidden = false; f.querySelector('.feuille').scrollTop = d; if (!garde) f.querySelector('.retour').focus({ preventScroll: true });
};
// Rien n'a changé : on ne touche pas à la liste, pour retrouver exactement sa place. Sinon, on revient sur le lieu quitté.
addEventListener('popstate', () => {
  if (!ouverte) return; const id = ouverte.id; ouverte = null; $('fiche').hidden = true; $('fiche').replaceChildren(); if (!sale) return;
  sale = false; peins(); document.querySelector(`#ecran-${ecran} [data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' });
});
// À qui est ce téléphone ? Posé une fois, avant le premier avis : chacun garde le sien.
A.demandeQui = async () => { if (A.carnet.quiChoisi) return true; const g = A.gens(), q = await choisir('À qui est ce téléphone ?', 'Chacun garde son avis. Ça se change dans le Carnet.', [['j', g?.j?.nom || 'Première personne'], ['p', g?.p?.nom || 'L’autre personne']]); if (q) A.carnet.qui = q; return !!q; };
// Un geste sur le tri : il dit ce qu'il a fait, et son bouton n'annule que lui.
A.fais = async (f, texte, duree = 10000) => {
  if (!A.carnet.pret) { bandeau('Ouvre d’abord le coffre, dans le Carnet.', { bouton: 'Y aller', action: () => A.ecran('carnet') }); return; }
  if (!await A.demandeQui()) return;
  try { const g = f(); bandeau(texte, { bouton: 'Annuler', duree, action: () => { try { bandeau(A.carnet.annuler(g) ? 'Annulé.' : 'Cet avis a changé depuis : je n’y touche pas.'); } catch { bandeau(explique('mémoire pleine')); } } }); } catch (e) { bandeau(e.code === 'pas ouvert' ? 'Le tri de ce téléphone est à relire au coffre : rien n’a été changé.' : explique('mémoire pleine')); }
};
A.change = (l, s, plus) => A.fais(() => A.carnet.statut(l.id, s, plus), `${l.nom} : ${STATUTS[s]}.${CACHES.has(s) ? ' Rangé, il quitte la carte.' : ''}`);
A.note = (l, i, v) => A.fais(() => A.carnet.note(l.id, i, v), `${l.nom} : noté.`);

// ---- la ville dans le téléphone ----
const valise = new Valise({ coffre: coffreIDB('voyages') });
async function range() {
  try { A.rangee = 0; await valise.remplir(VILLE, `villes/${VILLE}/carte.pmtiles`, { version: VERSION_CARTE, progres: (a, t) => { const p = Math.round(a / t * 100); if (p !== A.rangee) { A.rangee = p; if (ecran === 'carnet') peins(); } } }); A.rangee = true; carte?.chezSoi(valise.source(VILLE)); navigator.storage?.persist?.(); } catch { A.rangee = false; }
  if (ecran === 'carnet') peins();
  // les premières photos ensuite, doucement, pour les fiches sans réseau
  if (A.rangee !== true || navigator.connection?.saveData || !navigator.serviceWorker?.controller) return;
  const u = [...new Set(A.lieux.map(l => l.photos?.[0]?.fichier).filter(Boolean))].map(f => `villes/${VILLE}/photos/${f}`), c = await caches.open('photos').catch(() => null); if (!c) return;
  // une à la fois, avec une pause, et on s'arrête si une nouvelle version attend : un flot continu l'empêcherait de prendre la place de l'ancienne
  const sw = await navigator.serviceWorker.getRegistration();
  for (const x of u) { if (sw?.installing || sw?.waiting) return; if (await c.match(x)) continue; try { await fetch(x); } catch { return; } await new Promise(r => setTimeout(r, 200)); }
}
async function demarre() {
  const [villes, lieux] = await Promise.all([lisJson('villes/index.json'), lisJson(`villes/${VILLE}/lieux.json`)]);
  A.ville = villes.find(v => v.id === VILLE); A.lieux = lieux; A.carnet = new Carnet({ ville: VILLE, nom: A.ville.nom });
  E.lieux = ecranLieux(A, $('ecran-lieux')); E.carnet = ecranCarnet(A, $('ecran-carnet'));
  A.carnet.addEventListener('change', () => { if (!ouverte) peins(); else { sale = true; A.ouvrir(ouverte.id, { photo: ouverte.photo, garde: true }); } });
  A.carte = () => carte; window.APPLI = A; // pour les essais
  boutons(); peins(); window.DEMARRE = true;
  // la poignée se glisse aussi, vers le haut ou vers le bas
  let y0 = null; const v = $('volet'); v.addEventListener('touchstart', e => { y0 = e.target.closest('.poignee') ? e.touches[0].clientY : null; }, { passive: true });
  v.addEventListener('touchend', e => { if (y0 === null) return; const d = e.changedTouches[0].clientY - y0; y0 = null; if (Math.abs(d) < 30) return; e.preventDefault(); v.dataset.haut = d < 0 ? 'plein' : 'bas'; peins(); });
  A.carnet.synchroniser(); if (A.carnet.aCle && !A.gens()) A.carnet.gens().catch(() => {});
  addEventListener('online', () => { A.carnet.synchroniser(); if (A.rangee !== true) range(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (A.carnet.attente) A.carnet.synchroniser(); } else { A.carnet.synchroniser(); peins(); } });
  setInterval(() => { if (!document.hidden && ecran === 'carte' && !ouverte) peins(); }, 60000); // « ferme bientôt » avance avec l'heure
  const deja = await valise.complete(VILLE).catch(() => false); if (deja) A.rangee = true;
  try {
    const { Carte } = await import('./ecrans/carte.js');
    carte = new Carte({ centre: A.ville.centre, cadre: A.ville.cadre, source: deja ? valise.source(VILLE) : null, vue: reglage.lire('vue'), relief: reglage.lire('relief', false), lieu: id => A.ouvrir(id), groupe: ids => { groupe = ids; titreGroupe = 'au même endroit'; $('volet').dataset.haut = 'mi'; peins(); }, bouge: v => reglage.ecrire('vue', v) });
    boutons(); peins(); carte.pret.then(() => { window.PRET = true; });
  } catch { $('carte').replaceChildren(el('p', { class: 'avis' }, 'La carte ne peut pas s’afficher ici. La liste et ton tri marchent.')); window.PRET = true; }
  if (reglage.lire('gps', false)) suivre(false);
  lisJson(`villes/${VILLE}/credits.json`).then(c => { A.credits = c; }).catch(() => {});
  Promise.all([lisJson(`villes/${VILLE}/rues.json`), import('./coeur/trajets.js')]).then(([r, { creerTrajets }]) => { T = creerTrajets(r); calcule(); }).catch(() => {});
  setTimeout(range, 1500);
}
demarre().catch(() => { if (!window.DEMARRE) bandeau('L’appli n’a pas pu lire la ville. Vérifie le réseau et rouvre-la.', { bouton: 'Réessayer', action: () => location.reload(), duree: 0 }); });
