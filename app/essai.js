// Essai de l'iPhone, avant de construire l'appli : douze choses à vérifier sur le vrai téléphone.
// Aucune position n'est gardée ni envoyée : seulement sa précision.
import * as ml from './lib/maplibre-gl.js';
import { creerTrajets } from './coeur/trajets.js';
import { cap, vers } from './coeur/viseur.js';
import { Valise, coffreIDB } from './service/valise.js';
import { releve, heure } from './service/meteo.js';
const $ = i => document.getElementById(i), VERSION = 2, DEPOT = 'jobothua64-cyber/voyages', SAGRADA = [41.40369, 2.17433], SANTPAU = [41.4117, 2.1744];
const E = {
  gps: ['Position', 'Le téléphone dit où vous êtes, au mètre près.'],
  boussole: ['Boussole', 'Pour viser un monument et savoir son nom.'],
  carte: ['Carte 3D', 'La ville en relief, fluide sous le doigt.'],
  trajet: ['Trajet', 'Un vrai chemin à pied, calculé sans internet.'],
  avion: ['Sans réseau', 'Mets le mode avion, ferme tout, rouvre par l’icône.'],
  icone: ['Icône', 'Touche Partager, puis « Sur l’écran d’accueil », et rouvre par l’icône.'],
  place: ['Place', 'De quoi garder plusieurs villes dans le téléphone.'],
  garde: ['Mémoire', 'Le téléphone promet de ne pas faire le ménage dans ton tri.', 'Rouvre par l’icône, puis relance les essais.'],
  meteo: ['Météo', 'Le temps qu’il fait, demandé à l’instant.'],
  github: ['Coffre', 'L’appli sait parler à GitHub, là où ton tri sera gardé.'],
  voix: ['Voix', 'Écouter une fiche en marchant.'],
  ecran: ['Écran', 'L’écran reste allumé pendant que vous marchez.']
};
let R = {}; try { R = JSON.parse(localStorage.getItem('essai-iphone')) || {}; } catch {}
const garde = () => { try { localStorage.setItem('essai-iphone', JSON.stringify(R)); } catch {} };
const attends = (p, s, m = 'trop long') => Promise.race([p, new Promise((_, x) => setTimeout(() => x(new Error(m)), s * 1000))]);
const demande = (p, s) => attends(p, s, 'Pas de réponse.').catch(() => { throw new Error('Pas de réponse. Vérifie le réseau et relance.'); });
const MOTS = { ok: 'réussi', non: 'non', faire: 'à faire', cours: 'en cours', '': 'pas encore essayé' };
function peins(k) { const [e = '', v = ''] = R[k] || [], b = $('f-' + k); b.className = 'f ' + e; b.querySelector('span').textContent = v; b.setAttribute('aria-label', `${E[k][0]} : ${MOTS[e]}${v ? ', ' + v : ''}`); }
function dis(k) { const [e = '', v = '', d = ''] = R[k] || []; $('detail').textContent = `${E[k][0]} : ${MOTS[e]}. ${e === 'non' && d ? d : e === 'ok' ? d || E[k][1] : e === 'faire' ? E[k][2] || E[k][1] : E[k][1]}`; }
function note(k, e, v = '', d = '', t = '') { R[k] = [e, v, d, t]; garde(); peins(k); } // t : le détail technique, seulement dans le résultat copié
$('fenetres').append(...Object.keys(E).map(k => { const b = document.createElement('button'); b.type = 'button'; b.id = 'f-' + k; b.innerHTML = '<div class="v"><span></span><i></i></div><b></b>'; b.querySelector('b').textContent = E[k][0]; b.onclick = () => dis(k); return b; }));
Object.keys(E).forEach(k => { if (R[k]?.[0] === 'cours') delete R[k]; peins(k); });

// ---- ce qui se voit dès l'ouverture ----
const icone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const sw = 'serviceWorker' in navigator ? navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready) : Promise.reject(new Error('pas de mode sans réseau'));
sw.catch(() => {});
// Une version plus récente vient d'arriver : on la montre tout de suite. Sans ça, la première ouverture après une mise à jour affiche encore l'ancienne. Jamais pendant un essai.
let occupe = false;
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { const f = () => occupe ? setTimeout(f, 500) : location.reload(); f(); }, { once: true });
function ouverture() {
  if (icone) note('icone', 'ok', 'oui'); else if (R.icone?.[0] !== 'ok') note('icone', 'faire', 'à faire');
  if (!navigator.onLine && navigator.serviceWorker?.controller) note('avion', 'ok', 'oui', 'Ouvert sans aucun réseau.'); else if (R.avion?.[0] !== 'ok') note('avion', 'faire', 'à faire');
}
// ---- la ville, dans un seul fichier, rangée dans le téléphone ----
const valise = new Valise({ coffre: coffreIDB('voyages') });
async function ville() {
  const deja = await valise.complete('barcelone').catch(() => false);
  if (!deja) $('legende').textContent = 'Barcelone arrive…';
  const f = await valise.remplir('barcelone', 'villes/barcelone/carte.pmtiles', { version: '20261231', progres: (a, t) => { $('legende').textContent = `Barcelone arrive : ${Math.round(a / t * 100)} % de ${Math.round(t / 1e6)} Mo`; } });
  return { source: valise.source('barcelone'), mo: f.taille / 1e6, dou: deja ? 'téléphone' : 'réseau' };
}
let carte, pret, T;
// Le trajet se calcule sans la carte : si la 3D manque, il doit marcher quand même.
const chemin = (async () => {
  T = creerTrajets(await (await fetch('villes/barcelone/rues.json')).json());
  const t0 = performance.now(), o = T.options(SAGRADA, SANTPAU)[0]; E.trajet.ms = Math.max(1, Math.round(performance.now() - t0)); E.trajet.min = Math.round(o.minutes);
  return o.etapes[0].trace.map(p => { const [a, b] = T.versLatLon(p); return [b, a]; });
})();
chemin.catch(() => {});
async function dessine() {
  const { source, mo, dou } = await ville(), trace = await chemin, P = new pmtiles.Protocol(); P.add(new pmtiles.PMTiles(source)); ml.addProtocol('pmtiles', P.tile);
  ml.setWorkerUrl(new URL('app/lib/maplibre-gl-worker.js', location.href).href);
  const G = ['get', 'kind'], rue = (id, w, c, l) => ({ id, type: 'line', source: 'v', 'source-layer': 'roads', filter: ['in', G, ['literal', l]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, w * .12, 18, w * 3.2] } });
  carte = new ml.Map({ container: 'carte', center: [2.1744, 41.4058], zoom: 15.2, pitch: 62, bearing: 18, maxPitch: 70, attributionControl: false, fadeDuration: 0, pixelRatio: Math.min(devicePixelRatio || 1, 2),
    style: { version: 8, glyphs: new URL('app/lib/polices/', location.href).href + '{fontstack}/{range}.pbf', sources: { v: { type: 'vector', url: 'pmtiles://barcelone', attribution: '© OpenStreetMap' }, t: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: trace } } } },
      light: { anchor: 'map', position: [1.4, 250, 50], color: '#ffe3c4', intensity: .42 }, sky: { 'sky-color': '#2a3a68', 'horizon-color': '#c08e93', 'fog-color': '#8d86a3', 'sky-horizon-blend': .7, 'horizon-fog-blend': .8, 'fog-ground-blend': .75 },
      layers: [{ id: 'sol', type: 'background', paint: { 'background-color': '#56648f' } }, { id: 'vert', type: 'fill', source: 'v', 'source-layer': 'landuse', filter: ['in', G, ['literal', ['park', 'garden', 'grass', 'forest', 'wood', 'cemetery', 'pitch']]], paint: { 'fill-color': '#4b7a70' } }, { id: 'eau', type: 'fill', source: 'v', 'source-layer': 'water', paint: { 'fill-color': '#2f4a86' } },
        rue('r1', 3, '#7c88b0', ['path', 'other']), rue('r2', 6, '#8d99bf', ['minor_road']), rue('r3', 9, '#a7b1d2', ['major_road', 'highway']),
        { id: 'tb', type: 'line', source: 't', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#5a3d00', 'line-width': 10 } }, { id: 't', type: 'line', source: 't', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffd766', 'line-width': 6 } },
        { id: 'bati', type: 'fill-extrusion', source: 'v', 'source-layer': 'buildings', minzoom: 13, paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'height'], 9], 0, '#e8c3a8', 30, '#e0a98a', 90, '#cf7d5f'], 'fill-extrusion-height': ['coalesce', ['get', 'height'], 9], 'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0], 'fill-extrusion-opacity': 1 } },
        { id: 't2', type: 'line', source: 't', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffd766', 'line-width': 6, 'line-opacity': .55 } },
        { id: 'noms', type: 'symbol', source: 'v', 'source-layer': 'roads', minzoom: 15.6, layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12 }, paint: { 'text-color': '#fff', 'text-halo-color': '#3b4a7a', 'text-halo-width': 1.5 } }] } });
  carte.addControl(new ml.AttributionControl({ compact: true }), 'bottom-right');
  carte.on('error', e => { window.ERREURS = [...(window.ERREURS || []), String(e.error?.message || e.error)]; });
  await attends(new Promise(r => carte.once('idle', r)), 60, 'la carte ne finit pas de se dessiner');
  $('legende').textContent = `Barcelone, ${dou === 'téléphone' ? 'lue dans ton téléphone' : 'rangée dans ton téléphone'} (${mo.toFixed(0)} Mo).\nDe la Sagrada à Sant Pau : ${E.trajet.min} min à pied.`;
  window.PRET = true;
}
ouverture(); pret = dessine().catch(e => { const t = String(e?.message || e), m = /webgl/i.test(t) ? 'Ce navigateur n’affiche pas la 3D. Ouvre la page dans Safari, sur l’iPhone.' : navigator.onLine ? 'La carte n’a pas pu s’ouvrir. Ferme la page, rouvre-la et relance.' : 'La carte attend le réseau pour se ranger dans le téléphone.'; $('legende').textContent = m; throw Object.assign(new Error(m), { technique: t }); }); pret.catch(() => {});

// ---- les essais ----
const essais = {
  async gps() { const t = performance.now(), p = await attends(new Promise((r, x) => navigator.geolocation.getCurrentPosition(r, e => x(new Error(e.code === 1 ? 'Refusé. Réglages, Confidentialité, Service de localisation, Safari.' : 'Pas de position ici, essaie dehors.')), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })), 25, 'Pas de position ici, essaie dehors.'); E.gps.ici = [p.coords.latitude, p.coords.longitude]; const m = Math.round(p.coords.accuracy); return [`${m} m`, `À ${m} m près, en ${((performance.now() - t) / 1000).toFixed(1).replace('.', ',')} s.`]; },
  async boussole(permis) {
    if (typeof DeviceOrientationEvent === 'undefined') throw new Error('Pas de boussole sur cet appareil.');
    if (await permis === 'denied') throw new Error('Refusée. Ferme l’appli, rouvre-la et accepte le mouvement.');
    const e = await attends(new Promise(r => { const f = v => { const c = v.webkitCompassHeading ?? (v.absolute && v.alpha !== null ? 360 - v.alpha : null); if (c !== null && c !== undefined && c >= 0) { removeEventListener('deviceorientation', f); removeEventListener('deviceorientationabsolute', f); r({ c, p: v.webkitCompassAccuracy }); } }; addEventListener('deviceorientation', f); addEventListener('deviceorientationabsolute', f); }), 6, 'Pas de boussole sur cet appareil.');
    const s = E.gps.ici ? ` La Sagrada est vers ${vers(cap(E.gps.ici, SAGRADA))}.` : ''; return [`${Math.round(e.c)}°`, `Tu regardes vers ${vers(e.c)}${e.p > 0 ? `, à ${Math.round(e.p)}° près` : ''}.${s}`];
  },
  async carte() { await attends(pret, 60, 'La carte ne s’ouvre pas.'); let n = 0; const f = () => n++; carte.on('render', f); const t = performance.now(); carte.easeTo({ bearing: carte.getBearing() + 70, duration: 2500, easing: x => x }); await new Promise(r => carte.once('moveend', r)); carte.off('render', f); const i = Math.round(n / ((performance.now() - t) / 1000)); if (i < 12) return ['lente', `${i} images par seconde : on prendra la carte à plat.`]; return ['fluide', `${i} images par seconde.`]; },
  async trajet() { await attends(chemin, 60, 'Les rues ne sont pas là.'); return [`${E.trajet.min} min`, `Trouvé en ${E.trajet.ms} ms parmi ${T.taille.rues.toLocaleString('fr-FR')} bouts de rue.`]; },
  async place() { if (!navigator.storage?.estimate) throw new Error('Ce téléphone ne le dit pas.'); const q = await navigator.storage.estimate(), g = q.quota / 1e9; return [`${g < 10 ? g.toFixed(1).replace('.', ',') : Math.round(g)} Go`, `Une ville prend quelques dizaines de Mo.`]; },
  async garde() { if (!navigator.storage?.persist) throw new Error('Ce téléphone ne le propose pas. Ton tri aura quand même sa copie dans le coffre.'); if (await navigator.storage.persisted() || await navigator.storage.persist()) return ['oui', 'Mémoire protégée.']; if (!icone) return ['faire', 'à faire']; throw new Error('Pas promis. Ton tri aura quand même sa copie dans le coffre.'); },
  async meteo() { const m = await releve(41.39, 2.17); return [`${Math.round(m.temperature)} °C`, `À Barcelone, ${heure(m.quand, 'Europe/Madrid')} (${m.service}${m.rates.length ? ', en secours' : ''}).`, m.rates.join(' ; ')]; },
  async github() { const r = await demande(fetch('https://api.github.com/rate_limit', { cache: 'no-store' }), 12), j = await r.json(); if (!j.resources) throw new Error('GitHub ne répond pas comme prévu.'); return ['oui', 'GitHub répond à l’appli.']; },
  async voix() { if (!('speechSynthesis' in window)) throw new Error('Pas de voix ici.'); let v = speechSynthesis.getVoices(); if (!v.length) { await Promise.race([new Promise(r => speechSynthesis.addEventListener('voiceschanged', r, { once: true })), new Promise(r => setTimeout(r, 2500))]); v = speechSynthesis.getVoices(); } const f = v.filter(x => x.lang.startsWith('fr')); if (!f.length) throw new Error('Aucune voix française trouvée.'); return ['oui', `${f.length} voix en français.`]; },
  async ecran() { if (!navigator.wakeLock) throw new Error('Cet iPhone ne le permet pas.'); const w = await navigator.wakeLock.request('screen'); await w.release(); return ['oui', 'L’écran peut rester allumé.']; }
};
const os = () => { const m = navigator.userAgent.match(/(?:iPhone )?OS (\d+[_\d]*)|Version\/([\d.]+)/g); return m ? m.join(' ').replace(/_/g, '.') : navigator.userAgent.slice(0, 60); };
const bilan = () => `Essai de l’iPhone n° ${VERSION}, ${new Date().toLocaleString('fr-FR')}\n${os()}, écran ${screen.width} × ${screen.height}, ${icone ? 'ouvert par l’icône' : 'ouvert dans Safari'}\n` + Object.keys(E).map(k => { const [e = '', v = '', d = ''] = R[k] || []; return `${E[k][0]} : ${MOTS[e]}${v && v !== 'à faire' ? ` (${v})` : ''}${d ? `. ${d}` : ''}${R[k]?.[3] ? ` [${R[k][3].slice(0, 140)}]` : ''}`; }).join('\n');
function suite() { const reste = Object.keys(E).filter(k => R[k]?.[0] !== 'ok'); $('suite').hidden = false; $('lancer').textContent = 'Relancer les essais'; $('lancer').classList.add('discret'); document.body.classList.add('fini'); $('claude').href = `https://claude.ai/code/new?repo=${DEPOT}&q=${encodeURIComponent('Range ce résultat dans ETAT.md du coffre voyages-prive, partie « Essai de l’iPhone », puis dis-moi en trois lignes ce que ça change.\n\n' + bilan())}`; return reste; }
$('lancer').onclick = async () => {
  const permis = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : Promise.resolve('granted'); // dans le geste, sinon l'iPhone refuse
  occupe = true; $('lancer').disabled = true; $('lancer').textContent = 'Essais en cours…'; ouverture();
  for (const k of Object.keys(essais)) { R[k] = ['cours']; peins(k); }
  const un = async k => { try { const [v, d, t] = await essais[k](permis); if (v === 'faire') note(k, 'faire', d); else note(k, 'ok', v, d, t); } catch (e) { note(k, 'non', 'non', e?.message || 'Ça n’a pas marché.', e?.technique || e?.rates?.join(' ; ')); } };
  await Promise.all([(async () => { await un('gps'); await un('boussole'); })(), (async () => { await un('trajet'); await un('carte'); })(), ...['place', 'garde', 'meteo', 'github', 'voix', 'ecran'].map(un)]);
  $('lancer').disabled = false; const r = suite(), n = 12 - r.length;
  $('detail').textContent = r.length ? `${n} fenêtres allumées sur 12. Touche les autres pour savoir quoi faire. Ensuite, copie le résultat : il va dans ton message de départ.` : 'Toute la façade est allumée. Copie le résultat : il va dans ton message de départ.'; window.FINI = true; occupe = false;
};
$('copier').onclick = async () => { const t = bilan(); try { await navigator.clipboard.writeText(t); } catch { const z = document.createElement('textarea'); z.value = t; document.body.append(z); z.select(); document.execCommand('copy'); z.remove(); } $('copier').textContent = 'Copié'; setTimeout(() => { $('copier').textContent = 'Copier le résultat'; }, 1800); };
if (Object.keys(essais).some(k => R[k]?.[0] === 'ok')) suite();
if (/iPhone|iPad/.test(navigator.userAgent) && !icone) $('detail').textContent = 'D’abord, mets la page sur ton écran d’accueil : Partager, puis « Sur l’écran d’accueil ». Rouvre-la par l’icône et lance les essais.';
