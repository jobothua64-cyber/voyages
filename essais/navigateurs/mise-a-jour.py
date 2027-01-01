#!/usr/bin/env python3
"""Une mise à jour doit se voir dès la première ouverture, et une ouverture sans réseau doit marcher juste après.

Emploi : python3 essais/navigateurs/mise-a-jour.py
Copie l'appli dans un dossier provisoire, l'ouvre, change la version comme le ferait /publier, la rouvre une seule fois.
"""
import os, re, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
RACINE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); PORT = 8813; mal = []
d = tempfile.mkdtemp(); shutil.copytree(RACINE, d + '/appli', ignore=shutil.ignore_patterns('.git', 'photos')); a = d + '/appli/'
def change(f, m, r):
    t = open(a + f, encoding='utf-8').read(); n = re.sub(m, r, t, count=1); assert n != t, f; open(a + f, 'w', encoding='utf-8').write(n)
srv = subprocess.Popen(['node', a + 'essais/serveur.mjs', str(PORT)], cwd=a, stdout=subprocess.DEVNULL); time.sleep(1)
def attendre(g, quoi, n):
    t = time.time()
    while time.time() - t < n:
        try:
            if g.evaluate(quoi): return time.time() - t
        except Exception: pass
        time.sleep(.05)
    mal.append('jamais : ' + quoi); return None
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        c = b.new_context(viewport={'width': 390, 'height': 760}, locale='fr-FR'); g = c.new_page(); g.on('pageerror', lambda e: mal.append('erreur : ' + str(e)))
        g.goto(f'http://localhost:{PORT}/index.html'); attendre(g, '!!navigator.serviceWorker.controller', 30); g.wait_for_timeout(1500)
        g.evaluate("localStorage.setItem('temoin','gardé')")
        change('index.html', r'<title>[^<]*</title>', '<title>NOUVELLE</title>'); change('sw.js', r"VERSION = '[^']*'", "VERSION = 'appli-9999-01-01-1'")
        g.goto(f'http://localhost:{PORT}/index.html'); t = attendre(g, "document.title==='NOUVELLE'", 30)
        print(f'Nouvelle version vue dès la première ouverture, en {t:.1f} s' if t is not None else 'PREMIÈRE OUVERTURE : ENCORE L’ANCIENNE')
        if g.evaluate("localStorage.getItem('temoin')") != 'gardé': mal.append('la mémoire a été perdue')
        g.wait_for_timeout(1500); c.set_offline(True); srv.kill(); srv.wait(); g.reload(); t = attendre(g, "document.title==='NOUVELLE'", 20); print(f'Juste après, sans réseau : {t:.1f} s' if t is not None else 'Sans réseau : NE ROUVRE PAS'); b.close()
finally:
    srv.kill(); shutil.rmtree(d, ignore_errors=True)
print('\n'.join(['Problèmes :'] + mal) if mal else 'Aucun problème.'); sys.exit(1 if mal else 0)
