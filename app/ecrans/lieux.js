// Les listes : celle du volet sous la carte, et l'écran Lieux. Deux façons de ranger : près de toi, ce qui ferme quand.
import { STATUTS, statut } from '../coeur/tri.js';
import { RUBRIQUES, cherche, comptes, dernierReleve, ecrisHeures, ecrisJour, etat, parDistance, quiFermeQuand } from '../coeur/liste.js';
import { el, enMinutes, signe } from './outils.js';

export function phrase(l, e) { // l'état du lieu, avec ce qu'on ne sait pas dit en clair
  if (e.ouvert === null) { const d = dernierReleve(l.horaires); return d ? `Pas vérifié. ${ecrisJour(d.date).replace(/^\S+ /, 'Le ')} : ${ecrisHeures(d.h)}` : 'Horaires pas vérifiés'; }
  const doute = e.confiance === 'vérifié' ? '' : ', à revérifier';
  return e.ouvert && e.reste !== undefined && e.reste <= 90 ? `Ferme bientôt, ${e.texte.replace('Ouvert jusqu’à', 'à')}${doute}` : e.texte + doute;
}
export const teinte = e => e.ouvert === null ? 'doute' : !e.ouvert ? 'ferme' : e.reste !== undefined && e.reste <= 90 ? 'bientot' : 'ouvert';
export function ligne(A, l, m, e = etat(l, new Date(), A.ville.fuseau)) {
  const s = statut(A.carnet.doc, l.id, A.carnet.qui);
  return el('button', { class: 'ligne', 'data-id': l.id, onclick: () => A.ouvrir(l.id) }, signe(s, 34), el('span', { class: 'texte' }, el('b', {}, l.nom), el('span', { class: 'etat ' + teinte(e) }, phrase(l, e)), !l.pos && el('span', { class: 'etat doute' }, 'Pas encore placé sur la carte')), m !== null && m !== undefined && el('span', { class: 'min' }, enMinutes(m)), el('span', { class: 'cache' }, STATUTS[s]));
}
export function liste(A, lieux, rangement, max = Infinity) {
  if (!lieux.length) return [el('p', { class: 'rien' }, 'Aucun lieu ici.')];
  if (rangement === 'heures') {
    const r = quiFermeQuand(lieux, new Date(), A.ville.fuseau), o = [];
    if (!r.ouvert.length && !r.plustard.length && r.inconnu.length) o.push(el('p', { class: 'avis' }, `Aucun horaire contrôlé pour aujourd’hui sur ${r.inconnu.length} lieux : les derniers relevés datent de fin décembre 2026. L’appli ne dit donc pas « ouvert ».`));
    for (const [k, t] of Object.entries(RUBRIQUES)) if (r[k].length) o.push(el('h3', {}, `${t} (${r[k].length})`), ...r[k].map(x => ligne(A, x.l, A.minutes(x.l), x.e)));
    return o;
  }
  return parDistance(lieux, A.carnet.doc, A.carnet.qui, A.minutes).slice(0, max).map(x => ligne(A, x.l, x.m));
}
export const choixRangement = (r, quand) => el('div', { class: 'choix', role: 'group', 'aria-label': 'Ranger les lieux' }, [['pres', 'Près de toi'], ['heures', 'Ce qui ferme quand']].map(([k, t]) => el('button', { 'aria-pressed': String(r === k), onclick: () => quand(k) }, t)));

export function ecranLieux(A, racine) {
  const E = { s: null, q: '', r: 'pres' };
  const corps = el('div', { class: 'liste' }), porte = el('div', { class: 'accueil' }), cases = el('div', { class: 'cases' }), rang = el('div'), titre = el('h2', {}), compte = el('p', { class: 'compte' });
  const champ = el('input', { type: 'search', placeholder: 'Chercher un lieu', 'aria-label': 'Chercher un lieu', autocomplete: 'off', oninput: () => { E.q = champ.value; peins(); } });
  racine.append(el('h1', {}, 'Lieux'), porte, champ, cases, rang, titre, compte, corps);
  function peins() {
    const sans = !A.montreTri(); for (const x of racine.children) if (x !== porte && x.tagName !== 'H1') x.hidden = sans; porte.hidden = !sans; if (sans) { porte.replaceChildren(...A.accueil()); return; }
    const n = comptes(A.lieux, A.carnet.doc, A.carnet.qui);
    cases.replaceChildren(...Object.entries(STATUTS).map(([k, t]) => el('button', { class: 'case', 'aria-pressed': String(E.s === k), onclick: () => { E.s = E.s === k ? null : k; peins(); } }, signe(k, 34), el('b', {}, String(n[k])), el('span', {}, t))));
    rang.replaceChildren(choixRangement(E.r, k => { E.r = k; peins(); }));
    const base = E.s ? A.lieux.filter(l => statut(A.carnet.doc, l.id, A.carnet.qui) === E.s) : A.lieux, l = cherche(base, E.q);
    titre.textContent = E.s ? STATUTS[E.s] : 'Tous les lieux'; compte.textContent = l.length === A.lieux.length ? `${l.length} lieux` : `${l.length} sur ${A.lieux.length}`;
    corps.replaceChildren(...liste(A, l, E.r));
  }
  return { peins, montre: s => { E.s = s; E.q = champ.value = ''; } };
}
