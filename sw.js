// Garde l'appli dans le téléphone pour l'ouvrir sans réseau. À chaque nouvelle version, changer VERSION.
const VERSION = 'essai-3';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'app/essai.css', 'app/essai.js', 'app/coeur/trajets.js', 'app/coeur/viseur.js', 'app/service/valise.js', 'app/service/meteo.js', 'app/lib/maplibre-gl.js', 'app/lib/maplibre-gl-worker.js', 'app/lib/maplibre-gl.css', 'app/lib/pmtiles.js', 'app/lib/polices/sofia-condensed.woff2', 'app/lib/polices/sofia-condensed-ext.woff2', 'app/lib/polices/Noto Sans Regular/0-255.pbf', 'app/lib/polices/Noto Sans Regular/256-511.pbf', 'app/icones/icone-180.png', 'app/icones/icone-512.png', 'villes/barcelone/rues.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('essai-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.pmtiles')) return; // la ville est rangée à part
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
