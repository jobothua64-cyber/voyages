// Le tri dans ce téléphone et dans le coffre. Un geste s'écrit d'abord ici, puis part au coffre : au plus une fois toutes les 10 secondes, et quand l'appli passe à l'arrière-plan.
import { Depot } from './depot.js';
import { STATUTS, changerStatut, cle, depuisTexte, differences, ecrire, enTexte, revenirA, sauver } from '../coeur/tri.js';
import { copiePour } from '../coeur/liste.js';
const PROPRIO = 'jobothua64-cyber', COFFRE = 'voyages-prive', DELAI = 10000;
const M = { lire: k => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => localStorage.setItem(k, v), jeter: k => { try { localStorage.removeItem(k); } catch { /* rien */ } } };
export const reglage = { lire: (k, d = null) => { try { return JSON.parse(M.lire('r-' + k)) ?? d; } catch { return d; } }, ecrire: (k, v) => { try { M.ecrire('r-' + k, JSON.stringify(v)); } catch { /* un réglage perdu n'est pas grave */ } } };

export class Carnet extends EventTarget {
  constructor({ ville, nom, fetch: f, delai = DELAI }) {
    super(); this.ville = ville; this.delai = delai; this.timer = null; this.dernier = 0;
    this.tel = M.lire('telephone') || (() => { const t = 't' + Math.random().toString(36).slice(2, 8); try { M.ecrire('telephone', t); } catch { /* redonné à la prochaine ouverture */ } return t; })();
    const k = 'tri-' + ville; this.cleEssai = null;
    this.depot = new Depot({ proprio: PROPRIO, depot: COFFRE, chemin: `tri/${ville}.json`, nom, cleGitHub: () => this.cleEssai || M.lire('cle'), signature: () => `, téléphone ${this.tel}`, ...(f ? { fetch: f } : {}), memoire: { lire: () => M.lire(k), ecrire: x => M.ecrire(k, x) } });
    this.#repare(k, nom); this.doc = this.depot.local();
  }
  // Mémoire abîmée : l'original est mis de côté une fois, les lignes lisibles sont sauvées, et rien n'est montré comme complet avant d'avoir relu le coffre.
  #repare(k, nom) {
    const t = M.lire(k); if (!t) return; try { depuisTexte(t); return; } catch { /* abîmé */ }
    this.abime = true; reglage.ecrire('incomplet', true); try { M.ecrire(k + '-abime', t); } catch { /* plus de place : l'original reste en place tant qu'on n'a pas mieux */ }
    try { M.ecrire(k, enTexte(sauver(t, nom))); } catch { /* idem */ }
  }
  get qui() { return reglage.lire('qui') || 'j'; }
  set qui(q) { reglage.ecrire('qui', q); this.#dit(); }
  get quiChoisi() { return !!reglage.lire('qui'); }
  get aCle() { return !!M.lire('cle'); }
  get vide() { return !Object.keys(this.doc.cases).length; }
  get incomplet() { return !!this.abime || reglage.lire('incomplet', false); }
  get pret() { return !this.vide && !this.incomplet; } // un tri relu au coffre au moins une fois. Avant, on regarde mais on ne change rien : un geste écraserait le vrai tri.
  get garde() { return reglage.lire('garde'); } // { quand } : le dernier passage réussi au coffre
  get attente() { return reglage.lire('attente', false); }
  #dit() { this.dispatchEvent(new Event('change')); }
  // Rend le geste : ce qu'il a changé, de quoi le défaire, et lui seul.
  #pose(d) {
    if (!this.pret) throw Object.assign(new Error('tri pas ouvert'), { code: 'pas ouvert' });
    const avant = this.depot.local(); this.depot.garder(d); this.doc = d; reglage.ecrire('attente', true);
    const g = differences(avant, d).map(k => ({ k, avant: avant.cases[k]?.[0] ?? null, pose: d.cases[k] })); this.#dit(); this.bientot(); return g;
  }
  // Abîmé pendant que l'appli est ouverte : on le voit avant d'écrire, pas après.
  #sain() { const a = this.pret; this.#repare('tri-' + this.ville, this.depot.nom); if (a && !this.pret) { this.doc = this.depot.local(); this.#dit(); this.synchroniser(); } if (!this.pret) throw Object.assign(new Error('tri pas ouvert'), { code: 'pas ouvert' }); }
  statut(id, s, plus = {}) { this.#sain(); let d = changerStatut(this.depot.local(), id, this.qui, s, { tel: this.tel }); for (const [i, v] of Object.entries(plus)) d = ecrire(d, cle(id, this.qui, i), v, { tel: this.tel }); return this.#pose(d); }
  note(id, info, v) { this.#sain(); return this.#pose(ecrire(this.depot.local(), cle(id, this.qui, info), v, { tel: this.tel })); }
  // Une case changée depuis, ici ou sur l'autre téléphone, n'est pas touchée. Rend le nombre de cases remises.
  annuler(geste) { this.#sain(); let d = this.depot.local(), n = 0; for (const { k, avant, pose } of geste) if (JSON.stringify(d.cases[k]) === JSON.stringify(pose)) { d = ecrire(d, k, avant, { tel: this.tel }); n++; } if (n) this.#pose(d); return n; }
  // Revenir à une copie ne touche que mes avis, jamais ceux de l'autre.
  cible(ancien) { return copiePour(this.depot.local(), ancien, this.qui); }
  revenir(ancien) { this.#sain(); return this.#pose(revenirA(this.depot.local(), this.cible(ancien), { tel: this.tel })); }
  bientot() { if (!this.aCle || this.timer) return; this.timer = setTimeout(() => { this.timer = null; this.synchroniser(); }, Math.max(1200, this.dernier + this.delai - Date.now())); }
  async synchroniser() {
    if (!this.aCle) return { etat: 'sans clé' };
    clearTimeout(this.timer); this.timer = null; this.dernier = Date.now();
    let r;
    try { r = await this.depot.synchroniser(); } catch { r = { etat: 'mémoire pleine' }; }
    this.doc = this.depot.local(); this.etat = r.etat;
    if (r.etat === 'à jour') { reglage.ecrire('garde', { quand: Date.now() }); reglage.ecrire('incomplet', false); this.abime = false; reglage.ecrire('attente', !!this.timer); }
    this.#dit(); return r;
  }
  // La clé : essayée avant d'être gardée. Une mauvaise clé ne remplace jamais une bonne.
  async poserCle(c) {
    c = c.trim(); if (!/^github_pat_\w{20,}$/.test(c)) return { ok: false, etat: 'pas une clé' };
    this.cleEssai = c; let v; try { v = await this.depot.verifier(); } finally { this.cleEssai = null; }
    if (!v.ok) { this.etat = null; return v; }
    try { M.ecrire('cle', c); } catch { return { ok: false, etat: 'mémoire pleine' }; }
    const r = await this.synchroniser(); return { ok: r.etat === 'à jour', etat: r.etat };
  }
  oublierCle() { M.jeter('cle'); this.etat = null; this.#dit(); }
  copies(page = 1) { return this.depot.copies(30, page); }
  async copie(id) { const { doc } = await this.depot.distant(id); if (!doc) throw new Error('copie introuvable'); return doc; }
  async gens() { const r = await this.depot.f(this.depot.url('contents/gens.json'), { headers: this.depot.entetes(), cache: 'no-store' }); if (!r.ok) throw new Error('illisible'); const g = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob((await r.json()).content.replace(/\s/g, '')), c => c.charCodeAt(0)))); reglage.ecrire('gens', g); return g; }
  exporter() { return enTexte(this.depot.local()); }
  lireExport(s) { const d = depuisTexte(s); for (const [k, c] of Object.entries(d.cases)) if (k.endsWith('|statut') && c[0] !== null && !(c[0] in STATUTS)) throw new Error('avis inconnu : ' + c[0]); return d; }
}
