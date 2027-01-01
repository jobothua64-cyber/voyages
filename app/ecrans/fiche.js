// La fiche d'un lieu, par rubriques : ce qui ferme quand, les infos, sur place, ton avis.
import { RAISONS, STATUTS, lire, statut } from '../coeur/tri.js';
import { dernierReleve, ecrisHeures, ecrisJour, etat, semaine } from '../coeur/liste.js';
import { FRAIS, heure, minutes } from '../coeur/horaires.js';
import { el, enMinutes, signe, trait } from './outils.js';
import { phrase, teinte } from './lieux.js';
const jourCourt = j => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(j + 'T12:00:00Z'));
const sur = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x : null; } catch { return null; } };
export function source(u, vu) { // d'où vient l'info, et si elle a vieilli
  if (!vu) return el('p', { class: 'source' }, 'Pas vérifié.');
  const vieux = (Date.now() - Date.parse(vu)) / 864e5 > FRAIS, l = u && sur(u);
  return el('p', { class: 'source' }, vieux ? `À revérifier, relevé le ${jourCourt(vu)}` : `Relevé le ${jourCourt(vu)}`, l ? [' sur ', el('a', { href: l.href, target: '_blank', rel: 'noopener' }, l.hostname.replace(/^www\./, ''))] : ', source pas notée', '.');
}
const duree = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const rubrique = (t, ...c) => el('section', { class: 'rubrique' }, el('h2', {}, t), c);

const credite = (A, p) => { const c = p && A.credits?.[p.commons]; return c ? `${c.auteur}, ${c.licence}, Wikimedia Commons` : 'Wikimedia Commons'; };
// Les photos en plein écran : on glisse de l'une à l'autre
function plein(A, l, photo) {
  const d = el('dialog', { class: 'plein-ecran', 'aria-label': `Photos, ${l.nom}` }, el('div', { class: 'rouleau' }, l.photos.map((p, i) => { const im = el('img', { src: `villes/${A.ville.id}/photos/${p.fichier}`, alt: `${l.nom}, photo ${i + 1}` }); im.onerror = () => im.replaceWith(el('p', {}, 'Cette photo arrivera avec le réseau.')); return el('figure', {}, im, el('figcaption', {}, `${i + 1} sur ${l.photos.length}. Photo : ${credite(A, p)}`)); })), el('button', { class: 'rond', 'aria-label': 'Fermer les photos', onclick: () => d.close() }, trait('M5 5l14 14M19 5L5 19')));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal(); const r = d.firstChild; r.scrollLeft = photo * r.clientWidth;
}
export function fiche(A, l, photo = 0) {
  const e = etat(l, new Date(), A.ville.fuseau), m = A.minutes(l), C = A.carnet, s = statut(C.doc, l.id, C.qui), h = l.horaires, P = l.photos || [];
  const credit = P[photo] && A.credits?.[P[photo].commons];
  const img = P[photo] && el('img', { src: `villes/${A.ville.id}/photos/${P[photo].fichier}`, alt: l.nom, style: l.cadrage && !photo ? `object-position:${l.cadrage}` : null });
  if (img) img.onerror = () => img.replaceWith(el('p', { class: 'sansphoto' }, 'Photo pas encore dans ce téléphone : elle arrivera avec le réseau.'));
  const tete = el('header', { class: 'tete' }, img ? el('button', { class: 'grande', 'aria-label': 'Voir les photos en grand', onclick: () => plein(A, l, photo) }, img) : el('p', { class: 'sansphoto' }, 'Pas de photo'), el('button', { class: 'rond retour', 'aria-label': 'Fermer la fiche', onclick: () => history.back() }, trait('M15 4l-8 8 8 8')),
    P.length > 0 && el('button', { class: 'photos', onclick: () => plein(A, l, photo) }, P.length > 1 ? `${P.length} photos` : 'En grand'));
  const trop = e.ouvert && e.reste !== undefined && m !== null && l.duree && m + l.duree > e.reste;
  const bloc = el('div', { class: 'bloc' }, el('h1', {}, l.nom), el('p', { class: 'fort' }, phrase(l, e) + '.'), m !== null && el('p', { class: 'fort' }, `À ${enMinutes(m)} à pied.`), trop && el('p', {}, `Il resterait ${Math.max(0, Math.round(e.reste - m))} min sur place, pour une visite de ${duree(l.duree)}.`), l.accroche && el('p', {}, l.accroche));

  const d = dernierReleve(h), jours = h.type === 'heures' ? semaine(h, new Date(), A.ville.fuseau) : [];
  const ec = h.eclaire;
  const quand = rubrique('Ce qui ferme quand',
    h.type === 'dehors' ? [el('p', {}, 'Ça se voit de dehors, à toute heure.'), !h.vu && el('p', { class: 'source' }, 'Repris du guide de décembre 2026, source pas notée.')] : h.type === 'inconnu' ? el('p', {}, 'Horaires pas vérifiés.') :
      jours.some(j => j.h) ? el('table', {}, el('tbody', {}, jours.map((j, i) => el('tr', { class: i ? null : 'auj' }, el('th', { scope: 'row' }, i ? ecrisJour(j.jour) : 'aujourd’hui'), el('td', {}, j.h ? ecrisHeures(j.h) : 'pas vérifié'))))) : el('p', {}, 'Aucun horaire contrôlé pour les sept jours qui viennent.'),
    d && !jours.some(j => j.h) && el('p', {}, `Dernier jour relevé, ${ecrisJour(d.date)} : ${ecrisHeures(d.h)}. Un indice, pas une promesse.`),
    ec && el('p', {}, `Façade éclairée jusqu’à ${heure(minutes(ec.a))}${ec.mois ? ', seulement en saison' : ''}.`), h.note && el('p', {}, h.note + '.'), h.type === 'heures' && source(h.source, h.vu));

  const r = l.pratique?.reserver, rl = r?.lien && sur(r.lien), pl = l.lien && sur(l.lien);
  const infos = rubrique('Infos', el('dl', {}, [
    ['Prix', l.prix?.texte || 'pas vérifié'], l.duree && ['Visite', `environ ${duree(l.duree)}`], ['Adresse', l.adresse || 'pas vérifiée'], l.abri && ['Pluie', 'à l’abri'], l.montee && ['Accès', 'ça monte'], r?.conseil && ['Réserver', r.conseil],
    !l.pos ? ['Carte', 'pas encore placé'] : l.precision === 'approchee' && ['Carte', 'position approchée']
  ].filter(Boolean).map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))), l.prix && source(l.prix.source, l.prix.vu),
  rl ? el('a', { class: 'lien', href: rl.href, target: '_blank', rel: 'noopener' }, 'Réserver sur le site') : pl && el('a', { class: 'lien', href: pl.href, target: '_blank', rel: 'noopener' }, 'Ouvrir le site'));

  const place = rubrique('Sur place', l.relire && el('p', { class: 'avis' }, 'Textes écrits pour fin décembre 2026 : des détails ont pu changer.'), l.histoire && el('p', {}, l.histoire), l.regarder?.length && [el('h3', {}, 'À trouver des yeux'), el('ul', {}, l.regarder.map(x => el('li', {}, x)))], l.savoir && [el('h3', {}, 'À savoir'), el('p', {}, l.savoir)]);

  const raison = lire(C.doc, l.id, C.qui, 'raison'), dehors = lire(C.doc, l.id, C.qui, 'dehors', false);
  const change = (x, plus) => A.change(l, x, plus);
  const avis = rubrique('Ton avis', !A.carnet.pret && el('p', { class: 'avis' }, 'Ouvre d’abord le coffre, dans le Carnet, pour changer un avis.'), el('div', { class: 'statuts' }, Object.entries(STATUTS).map(([k, t]) => el('button', { 'aria-pressed': String(k === s), onclick: () => k !== s && change(k) }, signe(k, 30), t))),
    s === 'non' && [el('h3', {}, 'Pourquoi ?'), el('div', { class: 'puces' }, Object.entries(RAISONS).map(([k, t]) => el('button', { 'aria-pressed': String(raison === k), onclick: () => A.note(l, 'raison', raison === k ? null : k) }, t)))],
    s === 'vu' && el('div', { class: 'puces' }, el('button', { 'aria-pressed': String(!!dehors), onclick: () => A.note(l, 'dehors', !dehors) }, 'Seulement de dehors')));
  avis.id = 'avis';
  const bas = el('footer', { class: 'deux pied' }, l.pos ? el('a', { class: 'plein', href: `https://www.google.com/maps/dir/?api=1&destination=${l.pos.join(',')}&travelmode=walking`, target: '_blank', rel: 'noopener' }, 'Y aller') : el('a', { class: 'plein', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.nom} ${A.ville.nom}`)}`, target: '_blank', rel: 'noopener' }, 'Chercher'),
    el('button', { class: 'noir', onclick: () => avis.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, signe(s, 26), STATUTS[s]));
  return [el('div', { class: 'feuille' }, tete, bloc, quand, infos, place, avis, credit && el('p', { class: 'source credit' }, `Photo : ${credit.auteur}, ${credit.licence}, `, sur(credit.page) ? el('a', { href: sur(credit.page).href, target: '_blank', rel: 'noopener' }, 'Wikimedia Commons') : 'Wikimedia Commons', '.')), bas];
}
