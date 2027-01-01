// La mémoire en ligne : un fichier par ville dans le dépôt privé GitHub.
// Chaque enregistrement laisse une copie datée. Deux téléphones ne s'écrasent jamais :
// GitHub refuse une écriture faite sur une vieille copie, on relit, on fusionne, on recommence.
import { depuisTexte, differences, enTexte, fusion, pareil, vide } from '../coeur/tri.js';

const API = 'https://api.github.com';
const b64 = s => { const o = new TextEncoder().encode(s); let r = ''; for (let i = 0; i < o.length; i += 8192) r += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(r); };
const deb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
// GitHub dit « trop de demandes » par un 403 ou un 429 : on attend, ce n'est pas un refus de la clé
const trop = r => (r.status === 403 || r.status === 429) && (r.headers?.get('retry-after') !== null && r.headers?.get('retry-after') !== undefined || r.headers?.get('x-ratelimit-remaining') === '0');

export class Depot {
  // memoire : { lire() -> texte ou null, ecrire(texte) } (le téléphone). cleGitHub() -> la clé collée par la personne.
  constructor({ proprio, depot, chemin, nom, memoire, cleGitHub, fetch: f = (...a) => fetch(...a), attendre = ms => new Promise(r => setTimeout(r, ms)), signature = () => '' }) {
    Object.assign(this, { proprio, depot, chemin, nom, memoire, cleGitHub, f, attendre, signature });
    this.enCours = null; this.encore = false; this.etat = 'jamais';
  }
  // Mémoire du téléphone abîmée : on met le texte de côté sans le jeter, et on repart du coffre.
  local() { const s = this.memoire.lire(); if (!s) return vide(this.nom); try { return depuisTexte(s); } catch { this.memoire.deCote?.(s); return vide(this.nom); } }
  garder(doc) { this.memoire.ecrire(enTexte(doc)); } // plus de place : l'erreur remonte, l'écran doit la dire
  changer(fn) { const d = fn(this.local()); this.garder(d); return d; } // écrit d'abord dans le téléphone, toujours

  // Pas d'autre en-tête : le navigateur demanderait la permission à GitHub, et un refus ressemblerait à une panne de réseau.
  entetes() { const c = this.cleGitHub(); return { Accept: 'application/vnd.github+json', ...(c ? { Authorization: `Bearer ${c}` } : {}) }; }
  dire(code) { return this.etat = code === 401 ? 'clé refusée' : code === 429 || code === 'trop' ? 'plus tard' : code === 403 ? 'accès refusé' : code === 404 ? 'coffre introuvable' : code === 'abime' ? 'copie abîmée' : code >= 500 || code === undefined ? 'hors ligne' : 'refusé'; }
  url(suite) { return `${API}/repos/${this.proprio}/${this.depot}/${suite}`; }

  // Une clé qu'on vient de coller : elle voit le coffre, le tri y est, elle a le droit d'écrire. Sans ce contrôle, un coffre invisible ressemble à un coffre vide.
  // L'essai d'écriture dépose un fragment qui n'entre dans aucun fichier ni dans l'historique.
  async verifier() {
    let r;
    try {
      r = await this.f(this.url(`contents/${this.chemin}`), { headers: this.entetes(), cache: 'no-store' });
      if (r.status === 404) return { ok: false, etat: this.dire(404) };
      if (!r.ok) return { ok: false, etat: this.dire(trop(r) ? 'trop' : r.status) };
      try { depuisTexte(deb64((await r.json()).content)); } catch { return { ok: false, etat: this.dire('abime') }; }
      r = await this.f(this.url('git/blobs'), { method: 'POST', headers: { ...this.entetes(), 'Content-Type': 'application/json' }, body: JSON.stringify({ content: 'essai de la clé', encoding: 'utf-8' }) });
      if (!r.ok) return { ok: false, etat: trop(r) ? this.dire('trop') : r.status === 403 || r.status === 404 ? (this.etat = 'lecture seule') : this.dire(r.status) };
      return { ok: true, etat: this.etat = 'à jour' };
    } catch { return { ok: false, etat: this.etat = 'hors ligne' }; }
  }

  async distant(ref) {
    const r = await this.f(this.url(`contents/${this.chemin}${ref ? `?ref=${ref}` : ''}`), { headers: this.entetes(), cache: 'no-store' });
    if (r.status === 404) return { doc: null, sha: null };
    if (!r.ok) throw Object.assign(new Error('lecture refusée'), { code: trop(r) ? 'trop' : r.status });
    const j = await r.json();
    let doc; try { doc = depuisTexte(deb64(j.content)); } catch { throw Object.assign(new Error('copie abîmée'), { code: 'abime' }); } // on n'écrit jamais par-dessus : le gardien regarde
    return { doc, sha: j.sha };
  }
  synchroniser() {
    if (this.enCours) { this.encore = true; return this.enCours; }
    this.enCours = this.#tour().finally(() => { this.enCours = null; });
    return this.enCours;
  }
  async #tour() {
    let r;
    do { this.encore = false; r = await this.#unePasse(); } while (this.encore);
    return r;
  }
  async #unePasse() {
    for (let essai = 0; essai < 8; essai++) {
      let d;
      try { d = await this.distant(); } catch (e) { return { etat: this.dire(e.code), code: e.code }; }
      const local = this.local(), uni = d.doc ? fusion(local, d.doc) : local; // même instant : rien ne peut changer entre les deux
      if (!pareil(uni, local)) this.garder(uni);
      if (d.doc && pareil(uni, d.doc)) { this.etat = 'à jour'; return { etat: this.etat }; }
      if (!d.doc && !Object.keys(uni.cases).length) return { etat: this.dire(404), code: 404 }; // rien ici, rien là-bas : ce n'est pas « à jour »
      const n = d.doc ? differences(uni, d.doc).length : Object.keys(uni.cases).length;
      let w;
      try {
        w = await this.f(this.url(`contents/${this.chemin}`), { method: 'PUT', headers: { ...this.entetes(), 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `Tri ${this.nom} : ${n} changement${n > 1 ? 's' : ''}${this.signature()}`, content: b64(enTexte(uni)), ...(d.sha ? { sha: d.sha } : {}) }) });
      } catch { this.etat = 'hors ligne'; return { etat: this.etat }; }
      if (w.ok) { this.etat = 'à jour'; return { etat: this.etat, envoyes: n }; }
      if (w.status !== 409 && w.status !== 422) { const code = trop(w) ? 'trop' : w.status; return { etat: this.dire(code), code }; }
      await this.attendre(150 * 2 ** essai * (0.5 + Math.random())); // l'autre téléphone a écrit entre-temps
    }
    this.etat = 'à refaire'; return { etat: this.etat };
  }
  // Les copies de secours datées
  async copies(n = 30, page = 1) {
    const r = await this.f(this.url(`commits?path=${encodeURIComponent(this.chemin)}&per_page=${n}&page=${page}`), { headers: this.entetes() });
    if (!r.ok) throw Object.assign(new Error('copies illisibles'), { code: r.status });
    return (await r.json()).map(c => ({ id: c.sha, quand: c.commit.author.date, quoi: c.commit.message.split('\n')[0] }));
  }
}
