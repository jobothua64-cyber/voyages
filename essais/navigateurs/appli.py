#!/usr/bin/env python3
"""L'appli en entier, comme dans la vraie vie : coffre, tri, mode avion, deux téléphones, copies, version d'avant, avril 2027.

Emploi : python3 essais/navigateurs/appli.py [dossier des captures]
TRI=chemin et GENS=chemin : essayer avec une copie du vrai tri. Sans ça, un tri inventé.
"""
import json, os, re, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from faux_github import GH
RACINE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); PORT = 8821; U = f'http://localhost:{PORT}/'
cap = sys.argv[1] if len(sys.argv) > 1 else '/tmp/captures'; os.makedirs(cap, exist_ok=True); mal = []
L = json.load(open(RACINE + '/villes/barcelone/lieux.json')); IDS = [l['id'] for l in L]; NOM = {l['id']: l['nom'] for l in L}
if os.environ.get('TRI'): TRI = open(os.environ['TRI'], 'rb').read()
else: TRI = json.dumps({'format': 1, 'nom': 'Barcelone', 'cases': {f'{i}|j|statut': ['vu' if n < 30 else 'voir' if n < 50 else 'non' if n < 53 else 'trier', 1000, 'x'] for n, i in enumerate(sorted(IDS))}}).encode()
GENS = open(os.environ['GENS'], 'rb').read() if os.environ.get('GENS') else b'{"j":{"nom":"Un"},"p":{"nom":""}}'
ST = {k.split('|')[0]: v[0] for k, v in json.loads(TRI)['cases'].items() if k.endswith('|j|statut')}; VU = next(i for i in IDS if ST[i] == 'voir')
CLE = 'github_pat_BONNE' + 'x' * 30
d = tempfile.mkdtemp(); shutil.copytree(RACINE, d + '/a', ignore=shutil.ignore_patterns('.git', 'satellite')); a = d + '/a/'
def serveur(): s = subprocess.Popen(['node', a + 'essais/serveur.mjs', str(PORT)], cwd=a, stdout=subprocess.DEVNULL); time.sleep(.8); return s
def ok(t, x, plus=''):
    print(('  oui  ' if x else '  NON  ') + t + (f' ({plus})' if plus != '' else ''))
    if not x: mal.append(t)
def W(g, q, n=60):
    t = time.time()
    while time.time() - t < n:
        try:
            if g.evaluate(q): return time.time() - t
        except Exception: pass
        time.sleep(.03)
    mal.append('jamais : ' + q); return None
def tri(g): return g.evaluate("Object.fromEntries(Object.entries(APPLI.carnet.doc.cases).filter(([k])=>k.endsWith('|j|statut')).map(([k,v])=>[k.split('|')[0],v[0]]))")
srv = serveur()
try:
    with sync_playwright() as p:
        coupes = set(); b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); gh = GH(TRI, GENS)
        def tel(ou=(41.4078, 2.1746)):
            c = b.new_context(viewport={'width': 393, 'height': 793}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR', timezone_id='Europe/Paris', geolocation={'latitude': ou[0], 'longitude': ou[1], 'accuracy': 9}, permissions=['geolocation'], accept_downloads=True)
            c.route('https://api.github.com/**', lambda r: r.abort() if c in coupes else gh.rep(r)); g = c.new_page(); g.on('pageerror', lambda e: mal.append('erreur : ' + str(e))); return c, g
        def ouvre(g): g.goto(U); W(g, '!!window.DEMARRE')
        def coffre(g, n=0): g.locator('#volet').get_by_role('button', name='Ouvrir le coffre').click(); g.get_by_label('Ta clé').fill(CLE); g.locator('#ecran-carnet').get_by_role('button', name='Ouvrir le coffre').click(); W(g, "APPLI.carnet.etat==='à jour'&&!!document.querySelector('dialog')"); g.locator('dialog button').nth(n).click(); g.wait_for_timeout(200)
        def change(g, i, s):
            g.evaluate('i=>APPLI.ouvrir(i)', i); g.locator('.statuts').get_by_role('button', name=s, exact=True).click(); g.wait_for_timeout(120)
        def garde(g): g.evaluate('APPLI.carnet.synchroniser()'); g.wait_for_timeout(250)
        print('Un téléphone'); c, g = tel(); t = time.time(); ouvre(g); ok('premier écran en moins de 2,5 s', time.time() - t < 2.5, round(time.time() - t, 2))
        ok('sans clé, aucun lieu montré comme « à trier »', g.locator('.ligne').count() == 0); W(g, '!!window.PRET'); coffre(g); ok('tri identique au coffre, lieu par lieu', tri(g) == ST, len(ST)); ok('ouvrir n’écrit rien', gh.w == 0)
        n = lambda s: sum(v == s for v in ST.values()); g.wait_for_timeout(300); h = g.locator('#haut').inner_text(); ok('le nombre de rangés est écrit', f"{n('vu') + n('non')}\u00a0rangés" in h or f"{n('vu') + n('non')} rangés" in h)
        g.get_by_label('Ma position').click(); g.wait_for_timeout(1500); ok('minutes par les vraies rues', g.locator('#volet .min').first.inner_text().endswith('min'), g.locator('#volet .min').first.inner_text()); g.screenshot(path=cap + '/carte.png')
        W(g, 'APPLI.rangee===true', 90); g.wait_for_timeout(500); c.set_offline(True); coupes.add(c); g.evaluate("APPLI.carte().va([41.3797,2.1750],16)"); g.wait_for_timeout(2500); ok('dès la première séance, un autre quartier se dessine sans réseau', g.evaluate("APPLI.carte().m.queryRenderedFeatures({layers:['bati']}).length") > 20); c.set_offline(False); coupes.clear(); g.wait_for_timeout(2500)
        print('Mode avion'); c.set_offline(True); coupes.add(c); srv.kill(); srv.wait(); g.close(); g = c.new_page(); g.on('pageerror', lambda e: mal.append('erreur : ' + str(e))); ouvre(g); t = W(g, '!!window.PRET'); g.wait_for_timeout(1500)
        ok('fermée, rouverte sans réseau : carte et tri', t is not None and tri(g) == ST, f'{t:.1f} s'); ok('les rues sont dessinées', g.evaluate("APPLI.carte().m.queryRenderedFeatures({layers:['r2']}).length") > 20); g.screenshot(path=cap + '/avion.png')
        change(g, VU, 'Absolument'); g.evaluate('APPLI.carnet.synchroniser()'); g.wait_for_timeout(300); ok('un geste sans réseau est gardé', tri(g)[VU] == 'absolu' and g.evaluate('APPLI.carnet.attente')); g.screenshot(path=cap + '/fiche.png')
        print('Deux téléphones'); srv = serveur(); c2, g2 = tel((48.85, 2.35)); ouvre(g2); coffre(g2); autre = [i for i in IDS if ST[i] == 'trier'][:3]
        for i in autre[:2]: change(g2, i, 'Déjà vu')
        garde(g2); ok('le téléphone coupé n’a encore rien reçu', tri(g)[autre[0]] == 'trier'); coupes.clear(); c.set_offline(False); g.wait_for_timeout(1200); garde(g); garde(g2); att = {**ST, VU: 'absolu', autre[0]: 'vu', autre[1]: 'vu'}
        ok('rien de perdu des deux côtés', tri(g) == att and tri(g2) == att); g2.evaluate('history.back()'); g2.wait_for_timeout(200); g2.get_by_role('button', name='Carte', exact=True).click(); g2.get_by_label('Ma position').click(); g2.wait_for_timeout(1500); ok('loin de la ville : on le dit, sans minutes inventées', 'Tu n’es pas à Barcelone' in g2.locator('#volet').inner_text() and g2.locator('#volet .min').count() == 0); g2.screenshot(path=cap + '/loin.png')
        print('Annuler, copies, fichier'); change(g, autre[2], 'Pas pour nous'); g.locator('#bandeau').get_by_role('button', name='Annuler').click(); ok('annuler un geste', tri(g) == att); garde(g)
        g.evaluate('history.back()'); g.wait_for_timeout(200); g.get_by_role('button', name='Carnet').click(); g.get_by_role('button', name='Voir les copies').click(); g.wait_for_timeout(500); g.locator('.copies .ligne').last.click(); g.wait_for_timeout(400); q = g.locator('dialog').inner_text(); g.screenshot(path=cap + '/copie.png')
        ok('la copie montre ce qui change, avant', all(NOM[i].split(' : ')[0][:8] in q.replace('\u00a0', ' ') for i in (VU, autre[0], autre[1])) and tri(g) == att); g.get_by_role('button', name='Revenir à cette copie').click(); g.wait_for_timeout(300); ok('revenir à la copie', tri(g) == ST); g.locator('#bandeau').get_by_role('button', name='Annuler').click(); g.wait_for_timeout(200); ok('annuler ce retour', tri(g) == att)
        g.evaluate('delete Navigator.prototype.canShare');
        with g.expect_download() as x: g.get_by_role('button', name='Garder un fichier').click()
        f = json.load(open(x.value.path())); ok('le fichier contient tout le tri', {k.split('|')[0]: v[0] for k, v in f['cases'].items() if k.endswith('|j|statut')} == att); garde(g)
        print('Version d’avant'); bouton = g.get_by_role('button', name=re.compile('Revenir à la version d’avant')); ok('pas de bouton tant qu’il n’y a rien derrière', bouton.count() == 0)
        def change_f(f, m, r): s = open(a + f, encoding='utf-8').read(); s2 = re.sub(m, r, s, count=1); assert s != s2; open(a + f, 'w', encoding='utf-8').write(s2)
        change_f('index.html', '<title>[^<]*</title>', '<title>NOUVELLE</title>'); change_f('sw.js', "VERSION = '[^']*'", "VERSION = 'appli-2030-01-01-1'"); g.goto(U); W(g, "document.title==='NOUVELLE'&&!!window.DEMARRE", 30); g.wait_for_timeout(800); ok('la nouvelle version se voit, tri intact', tri(g) == att)
        g.get_by_role('button', name='Carnet').click(); g.wait_for_timeout(400); bouton.click(); W(g, "document.title==='Voyages'&&!!window.DEMARRE", 15); ok('un geste : la version d’avant, tri intact', tri(g) == att); g.goto(U); W(g, '!!window.DEMARRE'); ok('elle reste à la réouverture', g.title() == 'Voyages')
        g.get_by_role('button', name='Carnet').click(); g.wait_for_timeout(400); g.screenshot(path=cap + '/version.png'); g.get_by_role('button', name='Reprendre la dernière version').click(); W(g, "document.title==='NOUVELLE'", 15); ok('et retour à la dernière', g.title() == 'NOUVELLE')
        print('Avril 2027, et clé retirée'); c3, g3 = tel(); g3.clock.install(time='2027-04-14T11:00:00+02:00'); ouvre(g3); coffre(g3); g3.get_by_role('button', name='Lieux', exact=True).click(); g3.get_by_role('button', name='Ce qui ferme quand').last.click(); g3.clock.run_for(500); x = g3.locator('#ecran-lieux').inner_text().replace('\u00a0', ' '); ok('aucun lieu dit ouvert sans contrôle', not re.search(r'Ouvert jusqu|Ferme bientôt|Ouvre à', x) and 'Pas vérifié' in x); g3.screenshot(path=cap + '/avril.png')
        g.evaluate("localStorage.setItem('cle','github_pat_RETIREE'+'x'.repeat(30))"); garde(g); g.wait_for_timeout(300); ok('clé refusée : dit sur la carte, tri intact', 'Pas gardé au coffre' in g.locator('#haut').inner_text() and tri(g) == att)
        petits = g.evaluate("[...document.querySelectorAll('button,a[href]')].filter(e=>e.offsetParent&&!e.closest('.maplibregl-ctrl')&&!e.closest('p')).map(e=>[(e.getAttribute('aria-label')||e.textContent).slice(0,30),e.getBoundingClientRect()]).filter(([,r])=>r.width&&r.height<44).map(([t,r])=>t+' '+Math.round(r.height))"); print('Boutons de moins de 44 points :', petits or 'aucun'); b.close()
finally:
    srv.kill(); shutil.rmtree(d, ignore_errors=True)
print('\n'.join(['PROBLÈMES :'] + mal) if mal else 'Aucun problème.'); sys.exit(1 if mal else 0)
