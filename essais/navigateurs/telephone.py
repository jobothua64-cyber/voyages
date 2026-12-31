#!/usr/bin/env python3
"""Ouvre l'appli sur un téléphone simulé (moteur Chrome), puis la rouvre serveur éteint et réseau coupé.

Emploi : python3 essais/navigateurs/telephone.py [page] [condition « prêt »] [dossier des captures]
Exemple : python3 essais/navigateurs/telephone.py index.html "!!window.PRET" /tmp/captures
Sort avec une erreur si la page plante, déborde, ou ne rouvre pas sans réseau.
"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright
ICI = os.path.dirname(os.path.abspath(__file__)); page = sys.argv[1] if len(sys.argv) > 1 else 'index.html'; pret = sys.argv[2] if len(sys.argv) > 2 else '!!window.PRET'; dossier = sys.argv[3] if len(sys.argv) > 3 else '/tmp/captures'
os.makedirs(dossier, exist_ok=True); PORT = 8811; mal = []
srv = subprocess.Popen(['node', os.path.join(ICI, '..', 'serveur.mjs'), str(PORT)], stdout=subprocess.DEVNULL); time.sleep(1)
def attendre(g, quoi, n=90):
    t = time.time()
    while time.time() - t < n:
        try:
            if g.evaluate(quoi): return time.time() - t
        except Exception: pass
        time.sleep(.05)
    mal.append('jamais prêt : ' + quoi); return None
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        c = b.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR', timezone_id='Europe/Paris', geolocation={'latitude': 41.4036, 'longitude': 2.1744, 'accuracy': 8}, permissions=['geolocation'])
        g = c.new_page(); g.on('pageerror', lambda e: mal.append('erreur : ' + str(e)))
        g.goto(f'http://localhost:{PORT}/{page}'); t = attendre(g, pret); print(f'Première ouverture : {t:.1f} s' if t is not None else 'Première ouverture : non'); g.wait_for_timeout(600); g.screenshot(path=dossier + '/1-ouverture.png')
        if g.evaluate('document.documentElement.scrollWidth > innerWidth'): mal.append('la page déborde sur le côté')
        petits = g.evaluate("[...document.querySelectorAll('button,a[href],[role=button]')].filter(e=>e.offsetParent).map(e=>[(e.getAttribute('aria-label')||e.textContent).trim().slice(0,30),e.getBoundingClientRect()]).filter(([,r])=>r.width&&(r.height<44||r.width<44)).map(([t,r])=>`${t} ${Math.round(r.width)}x${Math.round(r.height)}`)")
        print('Boutons de moins de 44 points :', petits or 'aucun')
        g.wait_for_timeout(1500); c.set_offline(True); srv.kill(); srv.wait(); g.reload(); t = attendre(g, pret, 40); print(f'Sans réseau, serveur éteint : {t:.1f} s' if t is not None else 'Sans réseau : NE ROUVRE PAS'); g.wait_for_timeout(600); g.screenshot(path=dossier + '/2-sans-reseau.png'); b.close()
finally:
    srv.kill()
print('Captures dans', dossier); print('\n'.join(['Problèmes :'] + mal) if mal else 'Aucun problème.'); sys.exit(1 if mal else 0)
