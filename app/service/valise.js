// La valise : une ville rangée dans le téléphone, par tranches de 2 Mo.
// Réseau coupé en plein téléchargement : on reprend à la tranche suivante. Nouvelle version : l'ancienne reste utilisable jusqu'au bout.
export const TRANCHE = 2 * 1024 * 1024;

export function coffreIDB(nom = 'voyages') { // le vrai rangement du téléphone. Des tableaux d'octets, pas des Blob : Safari les refuse parfois
  let p;
  const bd = () => p ||= new Promise((r, x) => { const q = indexedDB.open(nom, 1); q.onupgradeneeded = () => q.result.createObjectStore('valise'); q.onsuccess = () => r(q.result); q.onerror = () => { p = null; x(q.error); }; });
  const fais = (m, f) => bd().then(d => new Promise((r, x) => { const t = d.transaction('valise', m), q = f(t.objectStore('valise')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => x(t.error || q.error); }));
  return { lire: k => fais('readonly', s => s.get(k)), ranger: (k, v) => fais('readwrite', s => s.put(v, k)), jeter: k => fais('readwrite', s => s.delete(k)) };
}

export class Valise {
  constructor({ coffre, fetch: f = (...a) => fetch(...a) }) { this.c = coffre; this.f = f; this.ram = new Map(); }
  async fiche(ville) { return (await this.c.lire(ville + '/fiche')) || null; }
  async complete(ville) { const f = await this.fiche(ville); return !!f?.bonne; }
  // progres(reçu, total) en octets
  async remplir(ville, url, { version = '1', progres = () => {} } = {}) {
    let f = (await this.fiche(ville)) || { bonne: null, cours: null };
    if (f.bonne?.version === version) return f.bonne;
    if (f.cours?.version !== version) { if (f.cours) await this.#jeter(ville, f.cours); f = { ...f, cours: { version, url, taille: null, fait: [] } }; await this.c.ranger(ville + '/fiche', f); }
    const c = f.cours, garde = async (i, b) => { await this.c.ranger(`${ville}/${version}/${i}`, b); c.fait[i] = true; await this.c.ranger(ville + '/fiche', f); progres(Math.min(c.fait.filter(Boolean).length * TRANCHE, c.taille), c.taille); };
    for (let i = 0; c.taille === null || i * TRANCHE < c.taille; i++) {
      if (c.fait[i]) continue;
      const r = await this.f(url, { headers: { Range: `bytes=${i * TRANCHE}-${(i + 1) * TRANCHE - 1}` }, cache: 'no-store' });
      if (r.status === 206) {
        const total = +(r.headers.get('content-range') || '').split('/')[1]; if (!total) throw new Error('taille inconnue');
        if (c.taille !== null && c.taille !== total) { await this.#jeter(ville, c); await this.c.ranger(ville + '/fiche', { ...f, cours: null }); throw new Error('le fichier a changé pendant le téléchargement, à relancer'); }
        c.taille = total; const b = await r.arrayBuffer(); if (b.byteLength !== Math.min(TRANCHE, total - i * TRANCHE)) throw new Error('tranche incomplète'); await garde(i, b);
      } else if (r.ok) { // l'hébergeur envoie tout d'un coup
        const b = await r.arrayBuffer(); c.taille = b.byteLength; for (let j = 0; j * TRANCHE < b.byteLength; j++) await garde(j, b.slice(j * TRANCHE, (j + 1) * TRANCHE)); break;
      } else throw new Error('ville introuvable (' + r.status + ')');
    }
    const vieille = f.bonne; f = { bonne: { version, url, taille: c.taille }, cours: null }; await this.c.ranger(ville + '/fiche', f); this.ram.clear(); if (vieille) await this.#jeter(ville, vieille);
    return f.bonne;
  }
  async #jeter(ville, x) { const n = Math.ceil((x.taille || 0) / TRANCHE) || x.fait?.length || 0; for (let i = 0; i < n; i++) await this.c.jeter(`${ville}/${x.version}/${i}`); }
  async vider(ville) { const f = await this.fiche(ville); if (!f) return; for (const x of [f.bonne, f.cours]) if (x) await this.#jeter(ville, x); await this.c.jeter(ville + '/fiche'); this.ram.clear(); }
  async octets(ville, debut, longueur) {
    const f = (await this.fiche(ville))?.bonne; if (!f) throw new Error('ville pas encore rangée');
    const fin = Math.min(debut + longueur, f.taille), s = new Uint8Array(Math.max(0, fin - debut));
    for (let i = Math.floor(debut / TRANCHE); i * TRANCHE < fin; i++) {
      const k = `${ville}/${f.version}/${i}`; let b = this.ram.get(k); if (!b) { b = await this.c.lire(k); if (!b) throw new Error('tranche perdue, ville à reprendre'); this.ram.set(k, b); if (this.ram.size > 6) this.ram.delete(this.ram.keys().next().value); }
      const o = i * TRANCHE, x = Math.max(debut, o), y = Math.min(fin, o + b.byteLength); s.set(new Uint8Array(b, x - o, y - x), x - debut);
    }
    return s.buffer;
  }
  source(ville) { return { getKey: () => ville, getBytes: async (o, l) => ({ data: await this.octets(ville, o, l) }) }; } // pour la carte (PMTiles)
}
