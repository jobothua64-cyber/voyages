// La carte : la ville, où tu es, les lieux groupés quand ils se touchent.
import * as ml from '../lib/maplibre-gl.js';
import { SIGNES, imageGroupe, imageSigne } from './outils.js';
const sombre = () => matchMedia('(prefers-color-scheme: dark)').matches;
const C = () => sombre() ? { sol: '#1d1c19', vert: '#1f3020', eau: '#12303c', r: ['#2a2824', '#35322d', '#45413a'], bati: '#262420', lab: '#d8d3c6', halo: '#1d1c19' } : { sol: '#ecebe3', vert: '#c9dcb6', eau: '#a9cfe0', r: ['#f6f5f0', '#ffffff', '#ffffff'], bati: '#dddbcf', lab: '#4a4840', halo: '#ffffff' };
const RANG = ['absolu', 'revoir', 'voir', 'trier', 'vu', 'non']; // un groupe prend la couleur de ce que tu veux le plus y voir
const G = ['get', 'kind'], FONTE = ['Noto Sans Regular'];
const rue = (id, w, c, l) => ({ id, type: 'line', source: 'v', 'source-layer': 'roads', filter: ['in', G, ['literal', l]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, w * .12, 18, w * 3.2] } });
const plat = s => s.replace(/’/g, "'").replace(/[^\u0020-\u01ff]/g, ''); // les polices de la carte s'arrêtent là

export class Carte {
  constructor({ centre, cadre, source, vue, relief, lieu, groupe, bouge }) {
    const P = this.P = new pmtiles.Protocol(); if (source) P.add(new pmtiles.PMTiles(source)); ml.addProtocol('pmtiles', P.tile);
    ml.setWorkerUrl(new URL('app/lib/maplibre-gl-worker.js', location.href).href);
    this.points = { type: 'FeatureCollection', features: [] }; this.moi = null; this.relief = relief; this.erreurs = 0;
    const url = source ? source.getKey() : new URL('villes/barcelone/carte.pmtiles', location.href).href;
    this.m = new ml.Map({ container: 'carte', center: vue?.c || [centre[1], centre[0]], zoom: vue?.z || 13, pitch: relief ? 55 : 0, bearing: vue?.b || 0, minZoom: 10, maxZoom: 19, maxPitch: 70, maxBounds: [[cadre[0] - .15, cadre[1] - .12], [cadre[2] + .15, cadre[3] + .12]], attributionControl: false, fadeDuration: 0, pixelRatio: Math.min(devicePixelRatio || 1, 2), dragRotate: true, style: this.#style(url) });
    this.url = url; const m = this.m;
    m.addControl(new ml.AttributionControl({ compact: true }), 'top-left');
    m.on('error', () => { this.erreurs++; });
    m.on('styleimagemissing', e => { if (e.id.startsWith('groupe-')) m.addImage(e.id, imageGroupe(RANG[+e.id.slice(7)]), { pixelRatio: 2 }); else if (SIGNES[e.id]) m.addImage(e.id, imageSigne(e.id), { pixelRatio: 2 }); });
    m.on('click', async e => {
      const b = 22, f = m.queryRenderedFeatures([[e.point.x - b, e.point.y - b], [e.point.x + b, e.point.y + b]], { layers: ['groupes', 'lieux'] }); if (!f.length) return;
      const d = x => { const p = m.project(x.geometry.coordinates); return Math.hypot(p.x - e.point.x, p.y - e.point.y); }, x = f.sort((a, c) => d(a) - d(c))[0];
      if (!x.properties.cluster) { lieu(x.properties.id); return; }
      const s = m.getSource('l'), z = await s.getClusterExpansionZoom(x.properties.cluster_id);
      if (z > 17.5) groupe((await s.getClusterLeaves(x.properties.cluster_id, 300, 0)).map(y => y.properties.id)); else m.easeTo({ center: x.geometry.coordinates, zoom: Math.min(z + .3, 18), duration: this.#doux() });
    });
    m.on('moveend', () => bouge({ c: m.getCenter().toArray(), z: m.getZoom(), b: m.getBearing() }));
    this.pret = new Promise(r => m.once('load', r));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { m.setStyle(this.#style(this.url), { diff: false }); });
  }
  // La ville vient de finir de se ranger : la suite se lit dans le téléphone, sans rien redessiner.
  chezSoi(source) { this.P.add(new pmtiles.PMTiles({ getKey: () => this.url, getBytes: source.getBytes })); }
  #doux() { return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500; }
  #style(url) {
    const c = C(), nom = (id, f, z, t) => ({ id, type: 'symbol', source: 'v', 'source-layer': 'places', minzoom: 0, maxzoom: z, filter: f, layout: { 'text-field': ['get', 'name'], 'text-font': FONTE, 'text-size': t }, paint: { 'text-color': c.lab, 'text-halo-color': c.halo, 'text-halo-width': 1.6 } });
    return { version: 8, glyphs: new URL('app/lib/polices/', location.href).href + '{fontstack}/{range}.pbf', light: { anchor: 'map', position: [1.4, 220, 45], intensity: .3 },
      sources: { v: { type: 'vector', url: 'pmtiles://' + url, attribution: '© OpenStreetMap' }, l: { type: 'geojson', data: this.points, maxzoom: 23, cluster: true, clusterMaxZoom: 22, clusterRadius: 38, clusterProperties: { mieux: ['min', ['get', 'o']] } }, moi: { type: 'geojson', data: this.#moi() } },
      layers: [{ id: 'sol', type: 'background', paint: { 'background-color': c.sol } },
        { id: 'vert', type: 'fill', source: 'v', 'source-layer': 'landuse', filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['in', G, ['literal', ['park', 'garden', 'grass', 'forest', 'wood', 'cemetery', 'pitch']]]], paint: { 'fill-color': c.vert } },
        { id: 'eau', type: 'fill', source: 'v', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': c.eau } },
        rue('r1', 3, c.r[0], ['path', 'other']), rue('r2', 6, c.r[1], ['minor_road']), rue('r3', 9, c.r[2], ['major_road', 'highway']),
        { id: 'bati', type: 'fill', source: 'v', 'source-layer': 'buildings', minzoom: 14, layout: { visibility: this.relief ? 'none' : 'visible' }, paint: { 'fill-color': c.bati } },
        { id: 'relief', type: 'fill-extrusion', source: 'v', 'source-layer': 'buildings', minzoom: 13, layout: { visibility: this.relief ? 'visible' : 'none' }, paint: { 'fill-extrusion-color': c.bati, 'fill-extrusion-height': ['coalesce', ['get', 'height'], 9], 'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0] } },
        { id: 'noms', type: 'symbol', source: 'v', 'source-layer': 'roads', minzoom: 14.5, layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': FONTE, 'text-size': 12 }, paint: { 'text-color': c.lab, 'text-halo-color': c.halo, 'text-halo-width': 1.5 } },
        nom('quartiers', ['in', G, ['literal', ['neighbourhood', 'macrohood']]], 15, 14),
        { id: 'precision', type: 'fill', source: 'moi', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#1f4bd8', 'fill-opacity': .15 } },
        { id: 'groupes', type: 'symbol', source: 'l', filter: ['has', 'point_count'], layout: { 'icon-image': ['concat', 'groupe-', ['get', 'mieux']], 'symbol-sort-key': ['get', 'mieux'], 'icon-allow-overlap': true, 'text-field': ['get', 'point_count_abbreviated'], 'text-font': FONTE, 'text-size': 16, 'text-allow-overlap': true }, paint: { 'text-color': ['case', ['==', ['get', 'mieux'], 3], '#16140f', '#ffffff'] } },
        { id: 'lieux', type: 'symbol', source: 'l', filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['get', 's'], 'icon-allow-overlap': true, 'symbol-sort-key': ['get', 'o'], 'text-field': ['step', ['zoom'], '', 14.3, ['get', 'nom']], 'text-font': FONTE, 'text-size': 13, 'text-max-width': 9, 'text-anchor': 'top', 'text-offset': [0, 1.35], 'text-optional': true }, paint: { 'text-color': sombre() ? '#ffffff' : '#16140f', 'text-halo-color': c.halo, 'text-halo-width': 2 } },
        { id: 'moi', type: 'circle', source: 'moi', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 8, 'circle-color': '#1f4bd8', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 4 } }] };
  }
  lieux(l) { // [{ lieu, s }]
    this.points = { type: 'FeatureCollection', features: l.map(({ lieu, s }) => ({ type: 'Feature', properties: { id: lieu.id, nom: plat(lieu.nom), s, o: RANG.indexOf(s) }, geometry: { type: 'Point', coordinates: [lieu.pos[1], lieu.pos[0]] } })) };
    this.pret.then(() => this.m.getSource('l')?.setData(this.points));
  }
  #moi() {
    if (!this.moi) return { type: 'FeatureCollection', features: [] };
    const { la, lo, p } = this.moi, r = Math.min(p, 2000) / 111320, k = Math.cos(la * Math.PI / 180), rond = Array.from({ length: 41 }, (_, i) => [lo + r / k * Math.cos(i * Math.PI / 20), la + r * Math.sin(i * Math.PI / 20)]);
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [rond] } }, { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lo, la] } }] };
  }
  position(la, lo, p) { this.moi = { la, lo, p }; this.pret.then(() => this.m.getSource('moi')?.setData(this.#moi())); }
  va(pos, z = 15.5, bas = 0) { this.m.easeTo({ center: [pos[1], pos[0]], zoom: Math.max(this.m.getZoom(), z), duration: this.#doux(), offset: [0, -bas / 2] }); }
  enRelief(oui) { this.relief = oui; for (const [id, v] of [['relief', oui], ['bati', !oui]]) this.m.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'); this.m.easeTo({ pitch: oui ? 55 : 0, bearing: 0, duration: this.#doux() }); }
}
