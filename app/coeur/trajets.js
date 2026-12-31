// À pied par les vraies rues, et en métro. Tout se calcule dans le téléphone, sans réseau.
// rues  = { x0, y1, kx, ky, w, h, r, m } : un quadrillage en mètres, x vers l'est, y vers le sud (voir outils/rues.py)
// metro = { s:[[nom,x,y]], l:[{k,n,c,m,s:[stations],t:[secondes],w:attente en minutes,d:[bouts]}], relie:[[a,b,min]], change:{station:{"L1,L3":min}} }
export const MARCHE = 78; // mètres par minute : 4,7 km/h, un pas tranquille

export function lireLignes(texte) { // lignes rangées en écarts successifs, pour tenir dans un petit fichier
  const b = Uint8Array.from(atob(texte), c => c.charCodeAt(0)), sortie = [];
  let i = 0;
  const u = () => { let r = 0, h = 0, c; do { c = b[i++]; r |= (c & 127) << h; h += 7; } while (c > 127); return r; };
  const z = () => { const v = u(); return v & 1 ? -(v + 1) / 2 : v / 2; };
  while (i < b.length) { let n = u(), x = 0, y = 0; const l = []; while (n--) { x += z(); y += z(); l.push(x, y); } sortie.push(l); }
  return sortie;
}

export function creerTrajets(rues, metro = { s: [], l: [] }) {
  const L = lireLignes(rues.r), VX = [], VY = [], AJ = [], cles = new Map();
  const point = (x, y) => { const k = x * 20000 + y; let i = cles.get(k); if (i === undefined) { i = VX.length; cles.set(k, i); VX.push(x); VY.push(y); AJ.push([]); } return i; };
  for (let e = 0; e < rues.m; e++) {
    const l = L[e], n = l.length, a = point(l[0], l[1]), b = point(l[n - 2], l[n - 1]);
    let d = 0; for (let i = 2; i < n; i += 2) d += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]);
    AJ[a].push(b, d, e); AJ[b].push(a, d, e);
  }
  const versMetres = ([lat, lon]) => [(lon - rues.x0) * rues.kx, (rues.y1 - lat) * rues.ky];
  const versLatLon = ([x, y]) => [rues.y1 - y / rues.ky, rues.x0 + x / rues.kx];
  const dedans = p => { const [x, y] = versMetres(p); return x > 0 && y > 0 && x < rues.w && y < rues.h; };
  const proche = (x, y) => { let b = 0, m = 1e18; for (let i = 0; i < VX.length; i++) { const d = (VX[i] - x) ** 2 + (VY[i] - y) ** 2; if (d < m) { m = d; b = i; } } return b; };

  // toutes les distances à pied depuis un point
  function depuis(x, y) {
    const n = VX.length, D = new Float64Array(n).fill(1e9), PV = new Int32Array(n).fill(-1), PE = new Int32Array(n).fill(-1), s = proche(x, y);
    const H = [[Math.hypot(VX[s] - x, VY[s] - y) * 1.2, s]]; D[s] = H[0][0];
    const met = v => { let i = H.length; H.push(v); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= v[0]) break; H[i] = H[p]; i = p; } H[i] = v; };
    const sort = () => { const t = H[0], v = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= v[0]) break; H[i] = H[c]; i = c; } H[i] = v; } return t; };
    while (H.length) { const [d, w] = sort(); if (d > D[w]) continue; const l = AJ[w]; for (let i = 0; i < l.length; i += 3) { const v = l[i], q = d + l[i + 1]; if (q < D[v]) { D[v] = q; PV[v] = w; PE[v] = l[i + 2]; met([q, v]); } } }
    const chemin = (v, X, Y) => { const p = []; if (X !== undefined) p.push([X, Y]); while (v >= 0 && PV[v] >= 0) { const l = L[PE[v]], q = [], inverse = !(l[0] === VX[v] && l[1] === VY[v]); for (let i = 0; i < l.length; i += 2) q.push([l[i], l[i + 1]]); if (inverse) q.reverse(); p.push(...q); v = PV[v]; } p.push([x, y]); return p.reverse(); };
    return { x, y, D, chemin };
  }
  const memoire = new Map();
  const depuisM = (x, y) => { const k = Math.round(x) + '_' + Math.round(y); let w = memoire.get(k); if (!w) { w = depuis(x, y); memoire.set(k, w); if (memoire.size > 16) memoire.delete(memoire.keys().next().value); } return w; };
  const metresVers = (w, x, y) => { const e = proche(x, y); return [w.D[e] + Math.hypot(VX[e] - x, VY[e] - y), e]; };

  // ---- métro ----
  const S = metro.s, LM = metro.l, NL = [], AT = S.map(() => []), RE = {}, bord = S.map(s => proche(s[1], s[2]));
  LM.forEach((l, li) => l.s.forEach((s, i) => { AT[s].push(NL.length); NL.push({ l: li, i, s }); }));
  const num = n => S.findIndex(s => s[0] === n);
  for (const [a, b, m] of metro.relie || []) { const x = num(a), y = num(b); (RE[x] ||= []).push([y, m]); (RE[y] ||= []).push([x, m]); }
  const noeud = (l, i) => AT[LM[l].s[i]].find(n => NL[n].l === l && NL[n].i === i);
  const change = (s, a, b) => { const c = metro.change?.[S[s][0]], k = [LM[a].k, LM[b].k].sort().join(); if (c && c[k] !== undefined) return c[k]; if (c && c['*'] !== undefined) return c['*']; return LM[b].m === 'bus' ? 4 : 3; };
  function metroEntre(wa, wb, sans, poids, pente) {
    const n = NL.length, D = Array(n).fill(1e9), Q = Array(n).fill(null), fini = Array(n).fill(0);
    const ds = (w, s) => w.D[bord[s]] / MARCHE + Math.hypot(VX[bord[s]] - S[s][1], VY[bord[s]] - S[s][2]) / MARCHE;
    NL.forEach((q, i) => { const l = LM[q.l]; if (!sans.has(l.k)) D[i] = ds(wa, q.s) * poids + (l.m === 'bus' ? 0 : 2) + l.w; });
    for (;;) {
      let u = -1; for (let i = 0; i < n; i++) if (!fini[i] && D[i] < 1e8 && (u < 0 || D[i] < D[u])) u = i; if (u < 0) break; fini[u] = 1;
      const q = NL[u], l = LM[q.l], va = (v, d, t) => { if (v !== undefined && !sans.has(LM[NL[v].l].k) && D[u] + d < D[v]) { D[v] = D[u] + d; Q[v] = [u, t]; } };
      if (q.i < l.s.length - 1) va(noeud(q.l, q.i + 1), l.t[q.i] / 60, 0);
      if (q.i) va(noeud(q.l, q.i - 1), l.t[q.i - 1] / 60, 0);
      AT[q.s].forEach(v => { if (NL[v].l !== q.l) va(v, change(q.s, q.l, NL[v].l) + LM[NL[v].l].w, 1); });
      (RE[q.s] || []).forEach(([s, m]) => AT[s].forEach(v => va(v, m + LM[NL[v].l].w, 1)));
    }
    let b = -1, m = 1e9; NL.forEach((q, i) => { const d = D[i] + ds(wb, q.s) * pente * poids + (LM[q.l].m === 'bus' ? 0 : 1.5); if (Q[i] && d < m) { m = d; b = i; } });
    if (b < 0) return null;
    const suite = []; for (let u = b; u !== null; u = Q[u] ? Q[u][0] : null) suite.unshift([u, Q[u] ? Q[u][1] : 1]);
    const sg = []; let c = null;
    suite.forEach(([u, t]) => { const q = NL[u]; if (t) { if (c) sg.push(c); c = { ligne: LM[q.l], stations: [q.s], ix: [q.i] }; } else { c.stations.push(q.s); c.ix.push(q.i); } }); sg.push(c);
    if (sg.some(g => g.stations.length < 2)) return null;
    sg.forEach(g => { let s = 0; for (let i = 1; i < g.ix.length; i++) s += g.ligne.t[Math.min(g.ix[i], g.ix[i - 1])]; g.minutes = s / 60; const sens = g.ix[1] > g.ix[0], r = g.ligne.s; g.direction = g.ligne.d ? g.ligne.d[sens ? 0 : 1] : S[r[sens ? r.length - 1 : 0]][0]; });
    const s0 = sg[0].stations[0], s1 = sg.at(-1).stations.at(-1), mA = ds(wa, s0) * MARCHE, mB = ds(wb, s1) * MARCHE;
    let t = mA / MARCHE + mB / MARCHE * pente + (sg[0].ligne.m === 'bus' ? 0 : 2) + (sg.at(-1).ligne.m === 'bus' ? 0 : 1.5);
    sg.forEach((g, i) => { t += g.minutes + g.ligne.w; if (i) { const p = sg[i - 1], a = p.stations.at(-1); g.change = a === g.stations[0] ? change(a, LM.indexOf(p.ligne), LM.indexOf(g.ligne)) : 4; t += g.change; } });
    return { mode: 'metro', minutes: t, marche: mA + mB, id: sg.map(g => g.ligne.k + g.stations[0] + g.stations.slice(-1)).join(),
      etapes: [{ type: 'marche', metres: mA, jusqua: S[s0][0], trace: wa.chemin(bord[s0], S[s0][1], S[s0][2]) },
        ...sg.map(g => ({ type: g.ligne.m, ligne: g.ligne.n, code: g.ligne.k, couleur: g.ligne.c, direction: g.direction, monter: S[g.stations[0]][0], descendre: S[g.stations.at(-1)][0], arrets: g.stations.length - 1, minutes: g.minutes, change: g.change || 0, trace: g.stations.map(s => [S[s][1], S[s][2]]) })),
        { type: 'marche', metres: mB, depuis: S[s1][0], trace: wb.chemin(bord[s1], S[s1][1], S[s1][2]).reverse() }] };
  }
  // a et b : [lat, lon]. montee : true si le lieu d'arrivée est en hauteur.
  function options(a, b, { montee = false } = {}) {
    const [ax, ay] = versMetres(a), [bx, by] = versMetres(b); if (Math.hypot(ax - bx, ay - by) < 60) return [];
    const wa = depuisM(ax, ay), wb = depuisM(bx, by), [d, e] = metresVers(wa, bx, by), pente = montee ? 1.5 : 1, note = o => o.minutes + Math.max(0, o.marche - 1500) / MARCHE * .6;
    const pied = { mode: 'pied', minutes: d / MARCHE * pente, marche: d, etapes: [{ type: 'marche', metres: d, trace: wa.chemin(e, bx, by) }] };
    if (d < 650 || !S.length) return [pied];
    const r = [], met = o => { if (o && !r.some(x => x.id === o.id)) r.push(o); return o; }, codes = o => o.etapes.filter(x => x.code).map(x => x.code);
    const mieux = met(metroEntre(wa, wb, new Set(), 1, pente));
    if (mieux) { codes(mieux).forEach(k => met(metroEntre(wa, wb, new Set([k]), 1, pente))); met(metroEntre(wa, wb, new Set(), 2.4, pente)); const bus = LM.filter(l => l.m === 'bus').map(l => l.k); if (codes(mieux).some(k => bus.includes(k))) met(metroEntre(wa, wb, new Set(bus), 1, pente)); }
    r.sort((x, y) => note(x) - note(y)); const k = r.filter(o => o.minutes <= r[0].minutes + 14 && o.minutes < pied.minutes + 12).slice(0, 3);
    if (pied.minutes <= k[0]?.minutes + 4 && pied.marche < 1600) return [pied, ...k];
    return [...k, pied].sort((x, y) => note(x) - note(y));
  }
  const metresAPied = (a, b) => { const w = depuisM(...versMetres(a)); return metresVers(w, ...versMetres(b))[0]; };
  // une seule recherche pour tous les lieux autour de soi : [lat,lon] -> minutes de marche
  const autourDe = a => { const w = depuisM(...versMetres(a)); return b => metresVers(w, ...versMetres(b))[0] / MARCHE; };
  return { versMetres, versLatLon, dedans, options, metresAPied, autourDe, taille: { rues: rues.m, points: VX.length, stations: S.length } };
}
