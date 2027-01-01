// Le carnet : le coffre, les copies, le fichier à garder, la version de l'appli.
import { comptes, resume } from '../coeur/liste.js';
import { demande, jolie } from '../service/version.js';
import { bandeau, demander, el, moment } from './outils.js';
// Le formulaire de GitHub arrive rempli : nom, durée d'un an, droit d'écrire. Il reste à choisir le coffre.
const CREER = 'https://github.com/settings/personal-access-tokens/new?name=Voyages+iPhone&description=Le+coffre+de+nos+voyages&target_name=jobothua64-cyber&expires_in=365&contents=write', CLES = 'https://github.com/settings/personal-access-tokens';
const DIT = {
  'pas une clé': 'Ce n’est pas une clé GitHub. Elle commence par « github_pat_ ». Recopie-la en entier.', 'clé refusée': 'GitHub refuse cette clé : elle est fausse, retirée ou arrivée au bout de son année. Ton tri reste dans ce téléphone.',
  'coffre introuvable': 'Cette clé ne voit pas le coffre. Sur GitHub, choisis « Only select repositories », puis « voyages-prive ».', 'lecture seule': 'Cette clé lit le coffre mais ne peut pas y écrire. Il faut « Contents : Read and write ».', 'accès refusé': 'Cette clé ne peut pas écrire dans le coffre. Il faut « Contents : Read and write ».',
  'hors ligne': 'Pas de réseau. Tout est gardé dans ce téléphone et partira tout seul au retour du réseau.', 'plus tard': 'GitHub demande d’attendre un peu. Ton tri reste ici et repartira tout seul.', 'copie abîmée': 'La copie du coffre est illisible. Je n’écris rien par-dessus. Dis-le à Claude.', 'mémoire pleine': 'Plus de place dans ce téléphone : libère-en, puis relance.'
};
export const explique = e => DIT[e] || `GitHub a répondu : ${e}.`;
const fichier = (nom, texte) => new File([texte], nom, { type: 'application/json' });

export function ecranCarnet(A, racine) {
  const C = A.carnet; let copies = null, page = 1, encore = false, message = '', enCours = false, V = null, saisie = '';
  // hors de l'écran, qui se redessine : sinon le fichier choisi se perd au retour du sélecteur
  const lecteur = el('input', { type: 'file', accept: '.json,application/json', class: 'cache', 'aria-label': 'Fichier à reprendre', tabindex: '-1', onchange: async () => { const f = lecteur.files[0]; if (!f) return; const t = await f.text(); lecteur.value = ''; let d; try { d = C.lireExport(t); if (d.nom && d.nom !== A.ville.nom) throw 0; } catch { bandeau('Ce fichier n’est pas un tri de ' + A.ville.nom + '. Rien n’a changé.'); return; } await revenir(d, 'Reprendre ce fichier'); } });
  document.body.append(lecteur);
  async function lisCopies(p) { const c = await C.copies(p); copies = p === 1 ? c : [...copies, ...c]; page = p; encore = c.length === 30; }
  const montre = (titre, ...c) => el('section', { class: 'rubrique' }, el('h2', {}, titre), c);
  async function poser(champ) {
    saisie = champ; enCours = true; message = 'Essai de la clé…'; peins(); const r = await C.poserCle(champ); enCours = false;
    message = r.ok ? '' : explique(r.etat); if (!r.ok) { peins(); return; }
    saisie = ''; await C.gens().catch(() => {}); A.ecran('carte'); await A.demandeQui(); bandeau('Coffre ouvert. Ton tri est là.');
  }
  function cle() {
    const champ = el('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'github_pat_…', 'aria-label': 'Ta clé' });
    champ.value = saisie; const dehors = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
    return montre('Ouvrir le coffre', dehors && el('p', { class: 'avis' }, 'Tu es dans Safari. Ouvre d’abord l’appli par son icône, sur l’écran d’accueil : une clé collée ici n’y serait pas.'), el('p', {}, 'Ton tri est gardé dans un coffre privé sur GitHub. Ce téléphone a besoin de sa clé, une seule fois.'),
      el('ol', { class: 'etapes' }, el('li', {}, el('a', { class: 'lien', href: CREER, target: '_blank', rel: 'noopener' }, 'Créer la clé sur GitHub'), ' Le nom, la durée et le droit d’écrire sont déjà remplis.'), el('li', {}, 'Sous « Repository access », touche « Only select repositories » et choisis « voyages-prive », rien d’autre.'), el('li', {}, 'Tout en bas : « Generate token ». Copie la clé.'), el('li', {}, 'Reviens ici et colle-la.')),
      champ, el('button', { class: 'plein large', disabled: enCours, onclick: () => poser(champ.value) }, enCours ? 'Essai en cours…' : 'Ouvrir le coffre'), message && el('p', { class: 'avis', role: 'alert' }, message), el('p', { class: 'source' }, 'La clé reste dans ce téléphone. Ne la colle jamais dans une discussion.'));
  }
  async function revenir(ancien, titre) {
    if (!await A.demandeQui()) return; // l'aperçu doit montrer les avis de la bonne personne
    const r = resume(C.doc, C.cible(ancien), new Map(A.lieux.map(l => [l.id, l.nom])));
    if (!r.statuts.length && !r.autres) { bandeau('Cette copie est identique à ton tri : rien à changer.'); return; }
    const oui = await demander(titre, [el('p', {}, `${r.statuts.length} lieu${r.statuts.length > 1 ? 'x changent' : ' change'} de case${r.autres ? `, et ${r.autres} note${r.autres > 1 ? 's' : ''}` : ''}. Seul ton avis bouge.`), el('ul', {}, r.statuts.slice(0, 40).map(x => el('li', {}, `${x.nom} : ${x.de} → ${x.vers}`)), r.statuts.length > 40 && el('li', {}, `et ${r.statuts.length - 40} autres`))], 'Revenir à cette copie');
    if (oui) A.fais(() => C.revenir(ancien), 'C’est revenu comme sur la copie.', 20000);
  }
  function coffre() {
    const g = C.garde, bon = !C.etat || C.etat === 'à jour';
    return montre('Le coffre', el('p', { class: bon ? 'fort' : 'avis' }, !bon ? explique(C.etat) : C.attente ? 'Un changement part au coffre…' : g ? `Gardé au coffre, ${moment(g.quand)}.` : 'Pas encore gardé.'), !bon && g && el('p', {}, `Dernière copie au coffre : ${moment(g.quand)}.`),
      el('button', { class: 'creux large', onclick: async () => { const r = await C.synchroniser(); bandeau(r.etat === 'à jour' ? 'Gardé au coffre.' : explique(r.etat)); } }, 'Garder maintenant'),
      el('h3', {}, 'Copies datées'), el('p', {}, 'Une copie à chaque enregistrement. Tu vois ce qui change avant de dire oui, et ça s’annule.'),
      copies ? el('div', { class: 'copies' }, copies.map(c => el('button', { class: 'ligne', onclick: async () => { try { await revenir(await C.copie(c.id), `La copie d${moment(c.quand).startsWith('le ') ? 'u ' + moment(c.quand).slice(3) : '’' + moment(c.quand)}`); } catch { bandeau('Copie illisible pour le moment. Vérifie le réseau.'); } } }, el('span', { class: 'texte' }, el('b', {}, moment(c.quand)), el('span', { class: 'etat' }, c.quoi.replace(/, téléphone \w+$/, '')))), encore && el('button', { class: 'creux large', onclick: async () => { try { await lisCopies(page + 1); } catch { bandeau('Les copies se lisent avec du réseau.'); } peins(); } }, 'Plus anciennes'))) : el('button', { class: 'creux large', onclick: async () => { try { await lisCopies(1); } catch { bandeau('Les copies se lisent avec du réseau.'); } peins(); } }, 'Voir les copies'));
  }
  function garder() {
    const n = comptes(A.lieux, C.doc, C.qui);
    return montre('Ton tri en fichier', el('p', {}, `${A.lieux.length} lieux : ${n.trier} à trier, ${n.voir} à voir, ${n.absolu} absolument, ${n.revoir} à revoir, ${n.vu} déjà vus, ${n.non} pas pour nous.`),
      el('div', { class: 'deux' }, el('button', { class: 'creux', onclick: async () => { const d = new Date().toLocaleDateString('sv'), f = fichier(`voyages-${A.ville.id}-${d}.json`, C.exporter()); try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const u = URL.createObjectURL(f), a = el('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); } }, 'Garder un fichier'), el('button', { class: 'creux', onclick: () => lecteur.click() }, 'Reprendre un fichier')));
  }
  async function bascule(quoi) { try { await demande(quoi); location.reload(); } catch (e) { bandeau(e.message); } }
  function appli() {
    const ville = A.rangee, p = [el('p', {}, V ? `Version ${jolie(V.figee || V.derniere)}${V.figee ? ', gardée à ta demande' : ''}.` : 'Version pas encore rangée dans ce téléphone.'), el('p', {}, ville === true ? 'Barcelone est dans ce téléphone : la carte marche sans réseau.' : typeof ville === 'number' ? `Barcelone se range dans le téléphone : ${ville} %.` : 'Barcelone n’est pas encore dans le téléphone : garde l’appli ouverte avec du réseau.')];
    if (V?.figee) p.push(el('button', { class: 'plein large', onclick: () => bascule('derniere') }, 'Reprendre la dernière version')); else if (V?.avant) p.push(el('button', { class: 'creux large', onclick: () => bascule('avant') }, `Revenir à la version d’avant (${jolie(V.avant)})`)); else p.push(el('p', { class: 'source' }, 'Pas encore de version d’avant : le bouton arrive avec la prochaine mise à jour.'));
    return montre('L’appli', p, el('p', {}, 'Changer de version ne touche jamais à ton tri.'), el('a', { class: 'lien', href: 'essai.html' }, 'Essayer ce que sait faire ce téléphone'));
  }
  function qui() {
    const g = A.gens(), nom = k => g?.[k]?.nom || (k === 'j' ? 'Première personne' : 'Deuxième personne');
    return montre('Ce téléphone', el('p', {}, 'Chacun garde son avis : ce que tu tries ici va à cette personne.'), el('div', { class: 'puces' }, ['j', 'p'].map(k => el('button', { 'aria-pressed': String(C.quiChoisi && C.qui === k), onclick: () => { C.qui = k; } }, nom(k)))),
      el('h3', {}, 'La clé'), el('div', { class: 'deux' }, el('a', { class: 'creux', href: CLES, target: '_blank', rel: 'noopener' }, 'Mes clés GitHub'), el('button', { class: 'creux', onclick: async () => { if (await demander('Oublier la clé ?', [el('p', {}, 'Ton tri reste dans ce téléphone, mais ne part plus au coffre. Pour la couper partout, retire-la aussi sur GitHub.')], 'Oublier la clé')) C.oublierCle(); } }, 'Oublier la clé')));
  }
  function peins() { const garde = racine.scrollTop; racine.replaceChildren(el('h1', {}, 'Carnet'), ...(C.aCle && !enCours ? [coffre(), garder(), qui(), appli()] : [cle(), ...(C.pret ? [garder()] : []), appli()])); racine.scrollTop = garde; }
  return { entre: () => { copies = null; }, peins: () => { if (!(document.activeElement?.type === 'password')) peins(); demande('etat').then(v => { const n = JSON.stringify(v) !== JSON.stringify(V); V = v; if (n && document.activeElement?.type !== 'password') peins(); }).catch(() => {}); } };
}
