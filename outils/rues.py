#!/usr/bin/env python3
"""Fabrique villes/<ville>/rues.json : les vraies rues d'une ville, pour calculer un trajet à pied sans réseau.

Emploi : python3 outils/rues.py <numéro OSM de la ville ou fichier .pbf> <ouest,sud,est,nord> <sortie.json>
Exemple : python3 outils/rues.py 42602 11.21,43.75,11.30,43.80 villes/florence/rues.json

Source : https://github.com/anvaka/index-large-cities (3 270 grandes villes, données © contributeurs OpenStreetMap, ODbL).
Ville absente de cette liste : prendre les rues avec outils/rues-osm.mjs (il faut l'accès à overpass-api.de).
"""
import base64, json, math, os, struct, sys, urllib.request
from collections import defaultdict

SRC = 'https://raw.githubusercontent.com/anvaka/index-large-cities/gh-pages/data/%d.pbf'

def lire(b):
    def vi(i):
        r = s = 0
        while 1:
            c = b[i]; i += 1; r |= (c & 127) << s; s += 7
            if c < 128: return r, i
    N, W, i = {}, [], 0
    while i < len(b):
        k, i = vi(i)
        if k & 7 == 0: _, i = vi(i); continue
        L, i = vi(i); e = i + L; f = k >> 3
        if f == 5:
            d = {}
            while i < e:
                k, i = vi(i)
                if k & 7 == 0: d[k >> 3], i = vi(i)
                else: d[k >> 3] = struct.unpack('<f', b[i:i + 4])[0]; i += 4
            N[d[1]] = (d.get(2), d.get(3))
        elif f == 6:
            w = []
            while i < e:
                k, i = vi(i)
                if k & 7 == 2:
                    l, i = vi(i); z = i + l
                    while i < z: v, i = vi(i); w.append(v)
                else: v, i = vi(i); w.append(v)
            W.append(w)
        i = e
    return N, W

def simplifier(p, tol):
    if len(p) < 3: return p
    garde = [False] * len(p); garde[0] = garde[-1] = True; pile = [(0, len(p) - 1)]
    while pile:
        a, b = pile.pop(); (x1, y1), (x2, y2) = p[a], p[b]; dx, dy = x2 - x1, y2 - y1; n = dx * dx + dy * dy; m, k = 0, -1
        for i in range(a + 1, b):
            x, y = p[i]; t = 0 if n == 0 else max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / n))
            d = math.hypot(x - x1 - t * dx, y - y1 - t * dy)
            if d > m: m, k = d, i
        if m > tol: garde[k] = True; pile += [(a, k), (k, b)]
    return [q for q, g in zip(p, garde) if g]

def ecrire(lignes):
    o = bytearray()
    def u(v):
        while v > 127: o.append(v & 127 | 128); v >>= 7
        o.append(v)
    z = lambda v: v * 2 if v >= 0 else -v * 2 - 1
    for l in lignes:
        px = py = 0; u(len(l))
        for x, y in l: u(z(x - px)); u(z(y - py)); px, py = x, y
    return base64.b64encode(bytes(o)).decode()

def fabriquer(N, W, cadre, tol=2.2):
    o, s, e, n = cadre; kx = math.cos(math.radians((s + n) / 2)) * 111320; ky = 111320
    a = next(iter(N.values())); inverse = not (s - 1 < a[0] < n + 1)  # certains fichiers rangent la longitude en premier
    P = {k: (((v[0] if inverse else v[1]) - o) * kx, (n - (v[1] if inverse else v[0])) * ky) for k, v in N.items()}
    w, h = (e - o) * kx, (n - s) * ky; dans = lambda k: k in P and -200 < P[k][0] < w + 200 and -200 < P[k][1] < h + 200
    adj = defaultdict(set)
    for r in W:
        for x, y in zip(r, r[1:]):
            if x != y and dans(x) and dans(y): adj[x].add(y); adj[y].add(x)
    croix = {k for k in adj if len(adj[k]) != 2}; vus = set(); E = []
    def suivre(x, y):
        p = [x, y]; vus.add((x, y)); vus.add((y, x))
        while p[-1] not in croix:
            q = [z for z in adj[p[-1]] if (p[-1], z) not in vus]
            if not q: break
            vus.add((p[-1], q[0])); vus.add((q[0], p[-1])); p.append(q[0])
        return p
    for x in [*croix, *[k for k in adj if k not in croix]]:
        for y in list(adj[x]):
            if (x, y) not in vus: E.append(suivre(x, y))
    par = {}
    def tete(x):
        while par.setdefault(x, x) != x: par[x] = par[par[x]]; x = par[x]
        return x
    for p in E: par[tete(p[0])] = tete(p[-1])
    c = defaultdict(int)
    for p in E: c[tete(p[0])] += 1
    grand = max(c, key=c.get); L = []
    for p in E:
        co = [(round(x), round(y)) for x, y in simplifier([P[k] for k in p], tol)]
        if len(set(co)) < 2 and co[0] == co[-1]: continue
        L.append((tete(p[0]) != grand, int(co[0][0] // 800), int(co[0][1] // 800), co))
    L.sort(key=lambda t: t[:3]); m = sum(1 for l in L if not l[0])
    return {'x0': o, 'y1': n, 'kx': kx, 'ky': ky, 'w': w, 'h': h, 'r': ecrire([l[3] for l in L]), 'm': m, 'source': '© contributeurs OpenStreetMap, ODbL. Rues : anvaka/index-large-cities'}, len(L)

if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    src, cadre, sortie = sys.argv[1], [float(x) for x in sys.argv[2].split(',')], sys.argv[3]
    if os.path.exists(src): b = open(src, 'rb').read()
    else:
        n = int(src); n = n if n > 3_600_000_000 else 3_600_000_000 + n
        try: b = urllib.request.urlopen(SRC % n, timeout=60).read()
        except Exception as x: sys.exit(f'Ville {src} absente de la liste ({x}). Voir outils/rues-osm.mjs')
    N, W = lire(b); R, total = fabriquer(N, W, cadre)
    os.makedirs(os.path.dirname(sortie) or '.', exist_ok=True)
    with open(sortie, 'w', encoding='utf-8') as f: json.dump(R, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
    print(f'{sortie} : {R["m"]} rues reliées, {total - R["m"]} isolées, {os.path.getsize(sortie) // 1024} Ko')
