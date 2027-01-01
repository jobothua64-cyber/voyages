// Un faux GitHub pour les essais : mêmes règles que le vrai pour lire, écrire et refuser une vieille copie.
import { createHash } from 'node:crypto';
const empreinte = b => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
export class FauxGitHub {
  constructor({ retard = 0, alea = Math.random } = {}) { this.fichiers = new Map(); this.suite = []; this.retard = retard; this.alea = alea; this.refus = 0; this.ecrits = 0; }
  // un « téléphone » : ce qu'il voit du réseau
  telephone() {
    const t = { reseau: true };
    t.fetch = async (url, o = {}) => {
      const dors = () => new Promise(r => setTimeout(r, this.alea() * this.retard));
      if (!t.reseau) throw new TypeError('Load failed');
      await dors();
      if (!t.reseau) throw new TypeError('Load failed');
      const r = this.#repondre(new URL(url), o);
      await dors();
      if (!t.reseau && this.alea() < 0.5) throw new TypeError('Load failed'); // coupure après l'écriture : le cas le plus piégeux
      return r;
    };
    return t;
  }
  #r(status, corps) { return { ok: status < 300, status, json: async () => JSON.parse(JSON.stringify(corps ?? null)) }; }
  #repondre(u, o) {
    if (u.pathname.endsWith('/git/blobs')) return this.lectureSeule ? this.#r(403, { message: 'Resource not accessible by personal access token' }) : this.#r(201, { sha: 'f' });
    const m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+\/(contents|commits)\/?(.*)$/);
    if (m[1] === 'commits') return this.#r(200, this.suite.filter(c => c.chemin === u.searchParams.get('path')).slice().reverse().slice(0, +u.searchParams.get('per_page') || 30).map(c => ({ sha: c.id, commit: { message: c.message, author: { date: c.date } } })));
    const chemin = m[2], ref = u.searchParams.get('ref'), f = ref ? this.suite.find(c => c.id === ref) : this.fichiers.get(chemin);
    if ((o.method || 'GET') === 'GET') return f ? this.#r(200, { sha: f.sha, content: f.octets.toString('base64') }) : this.#r(404, { message: 'Not Found' });
    const b = JSON.parse(o.body), octets = Buffer.from(b.content, 'base64');
    if (f && !b.sha) { this.refus++; return this.#r(422, { message: '"sha" wasn\'t supplied.' }); }
    if (f && b.sha !== f.sha || !f && b.sha) { this.refus++; return this.#r(409, { message: 'does not match' }); }
    const n = { chemin, sha: empreinte(octets), octets, message: b.message, date: new Date().toISOString(), id: empreinte(Buffer.from(String(this.suite.length) + b.message + octets.length)) };
    this.fichiers.set(chemin, n); this.suite.push(n); this.ecrits++;
    return this.#r(f ? 200 : 201, { content: { sha: n.sha }, commit: { sha: n.id } });
  }
}
