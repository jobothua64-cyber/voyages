#!/usr/bin/env python3
"""Même essai avec le moteur de Safari (WebKit, version Linux) : le plus proche d'un iPhone qu'on ait sans iPhone.

À installer une fois : apt-get install -y webkit2gtk-driver xvfb libgl1-mesa-dri && pip install --break-system-packages selenium
Emploi : xvfb-run -a -s "-screen 0 1000x1000x24" dbus-run-session -- python3 essais/navigateurs/safari.py [page] [condition] [dossier]
Ne remplace pas le vrai iPhone : ni GPS, ni boussole, ni voix, ni quota de place ici.
"""
import os, subprocess, sys, time
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
os.environ.update(WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS='1', LIBGL_ALWAYS_SOFTWARE='1', WEBKIT_DISABLE_DMABUF_RENDERER='1')
ICI = os.path.dirname(os.path.abspath(__file__)); page = sys.argv[1] if len(sys.argv) > 1 else 'index.html'; pret = sys.argv[2] if len(sys.argv) > 2 else '!!window.PRET'; dossier = sys.argv[3] if len(sys.argv) > 3 else '/tmp/captures'
os.makedirs(dossier, exist_ok=True); PORT = 8812; mal = []; d = None
srv = subprocess.Popen(['node', os.path.join(ICI, '..', 'serveur.mjs'), str(PORT)], stdout=subprocess.DEVNULL); time.sleep(1)
o = Options(); o.binary_location = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'; o.add_argument('--automation')
def attendre(quoi, n):
    t = time.time()
    while time.time() - t < n:
        try:
            if d.execute_script('return ' + quoi): return time.time() - t
        except Exception: pass
        time.sleep(.1)
    mal.append('jamais prêt : ' + quoi); return None
try:
    d = webdriver.WebKitGTK(options=o, service=Service('/usr/bin/WebKitWebDriver')); print('Moteur WebKit', d.capabilities.get('browserVersion'))
    d.set_window_size(430, 900); d.get(f'http://localhost:{PORT}/{page}'); t = attendre(pret, 80); print(f'Première ouverture : {t:.1f} s' if t is not None else 'Première ouverture : non'); time.sleep(3); d.save_screenshot(dossier + '/safari-1.png')
    srv.kill(); srv.wait(); d.get(f'http://localhost:{PORT}/{page}'); t = attendre(pret, 40); print(f'Serveur éteint : {t:.1f} s' if t is not None else 'Serveur éteint : NE ROUVRE PAS'); time.sleep(1); d.save_screenshot(dossier + '/safari-2.png')
finally:
    if d:
        try: d.quit()
        except Exception: pass
    srv.kill()
print('\n'.join(['Problèmes :'] + mal) if mal else 'Aucun problème.'); sys.exit(1 if mal else 0)
