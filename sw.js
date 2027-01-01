// Garde l'appli dans le téléphone pour l'ouvrir sans réseau, et garde la version d'avant pour y revenir en un geste.
// À chaque mise à jour : changer VERSION. Elle commence toujours par « appli- » : les pages d'essai d'avant ne comptent pas comme une version où revenir.
// Les messages « etat », « avant » et « derniere » ne changent plus jamais : une ancienne version de l'appli doit toujours pouvoir parler à ce fichier.
const VERSION = 'appli-2027-01-01-1';
const FICHIERS = ['./', 'index.html', 'essai.html', 'manifest.webmanifest', 'app/appli.css', 'app/appli.js', 'app/secours.js', 'app/essai.css', 'app/essai.js',
  'app/coeur/tri.js', 'app/coeur/horaires.js', 'app/coeur/liste.js', 'app/coeur/trajets.js', 'app/coeur/viseur.js',
  'app/service/depot.js', 'app/service/valise.js', 'app/service/meteo.js', 'app/service/version.js', 'app/service/carnet.js',
  'app/ecrans/outils.js', 'app/ecrans/carte.js', 'app/ecrans/fiche.js', 'app/ecrans/lieux.js', 'app/ecrans/carnet.js',
  'app/lib/maplibre-gl.js', 'app/lib/maplibre-gl-worker.js', 'app/lib/maplibre-gl.css', 'app/lib/pmtiles.js',
  'app/lib/polices/londrina.woff2', 'app/lib/polices/figtree.woff2', 'app/lib/polices/sofia-condensed.woff2', 'app/lib/polices/sofia-condensed-ext.woff2', 'app/lib/polices/Noto Sans Regular/0-255.pbf', 'app/lib/polices/Noto Sans Regular/256-511.pbf',
  'app/icones/icone-180.png', 'app/icones/icone-512.png', 'villes/index.json', 'villes/barcelone/lieux.json', 'villes/barcelone/rues.json', 'villes/barcelone/credits.json'];
const REGLAGES = 'reglages', PHOTOS = 'photos', CLE = '/versions';
async function lis() { const r = await (await caches.open(REGLAGES)).match(CLE); return r ? r.json() : { suite: [], figee: null }; }
async function ecris(x) { await (await caches.open(REGLAGES)).put(CLE, new Response(JSON.stringify(x))); ici = x; return x; }
let ici = null; // ce que dit le réglage, gardé en tête : il est lu à chaque fichier
const reglage = async () => ici ||= await lis();
const choisie = async () => { const r = await reglage(); return r.figee && await caches.has(r.figee) ? r.figee : VERSION; };
const precedente = r => { const s = r.suite.filter(v => v !== VERSION); return s.at(-1) || null; };

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const r = await lis(), toutes = await caches.keys(); let suite = r.suite.filter(v => v !== VERSION && toutes.includes(v));
  suite = [...suite.slice(-1), ...(r.figee && suite.includes(r.figee) ? [r.figee] : []), VERSION].filter((v, i, t) => t.indexOf(v) === i);
  await ecris({ suite, figee: suite.includes(r.figee) ? r.figee : null });
  await Promise.all(toutes.filter(k => /^(appli|essai)-/.test(k) && !suite.includes(k)).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('message', e => e.waitUntil((async () => {
  const r = await lis(), quoi = e.data?.quoi; let x = r;
  if (quoi === 'avant' && precedente(r) && await caches.has(precedente(r))) x = await ecris({ ...r, figee: precedente(r) });
  if (quoi === 'derniere') x = await ecris({ ...r, figee: null });
  e.ports[0]?.postMessage({ derniere: VERSION, avant: precedente(x), figee: x.figee });
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.pmtiles')) return; // la ville est rangée à part
  if (u.pathname.includes('/photos/')) { // une photo vue une fois reste dans le téléphone
    e.respondWith(caches.open(PHOTOS).then(async c => await c.match(e.request) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()).catch(() => {}); return r; }))); return;
  }
  e.respondWith(choisie().then(v => caches.open(v)).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
