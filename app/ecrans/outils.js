// De quoi fabriquer l'écran. Tout texte passe par textContent : rien de ce qui vient d'un fichier ou du réseau ne devient du code.
// « 17 h 30 », « 18 € » et les guillemets ne se coupent jamais en bout de ligne
export const insecable = s => s.replace(/(\d) (h|min|€|Mo|%)(?![a-zà-ÿ])/g, '$1\u00a0$2').replace(/\u00a0h (\d)/g, '\u00a0h\u00a0$1').replace(/« /g, '«\u00a0').replace(/ ([»:?!;])/g, '\u00a0$1');
export function el(nom, o = {}, ...dedans) {
  const e = document.createElement(nom); if (nom === 'button') e.type = 'button';
  for (const [k, v] of Object.entries(o)) { if (v === null || v === undefined || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...dedans.flat(9).filter(x => x !== null && x !== undefined && x !== false).map(x => typeof x === 'string' ? insecable(x) : x)); return e;
}
export const $ = id => document.getElementById(id);
// Un signe par statut : la couleur n'est jamais seule
export const SIGNES = {
  trier: ['#ffffff', '#16140f', 'M16 9v1M12.3 13a3.8 3.8 0 1 1 5.2 3.5c-1 .5-1.5 1-1.5 2.3M16 22.6v.4'], voir: ['#1f4bd8', '#ffffff', 'M16 10v12M10 16h12'],
  absolu: ['#d7301f', '#ffffff', 'M16 8.5l2.3 5 5.4.6-4 3.7 1.1 5.4-4.8-2.7-4.8 2.7 1.1-5.4-4-3.7 5.4-.6z'], revoir: ['#0b7a55', '#ffffff', 'M22 16a6 6 0 1 1-2-4.5M20.5 8v4h-4'],
  vu: ['#55524a', '#ffffff', 'M10 16.5l4 4 8-9'], non: ['#55524a', '#ffffff', 'M11 11l10 10M21 11L11 21']
};
const OCTO = 'M10 1h12l9 9v12l-9 9H10l-9-9V10z';
export function signe(s, t = 32) {
  const N = 'http://www.w3.org/2000/svg', v = document.createElementNS(N, 'svg'), [f, c, d] = SIGNES[s];
  v.setAttribute('viewBox', '0 0 32 32'); v.setAttribute('width', t); v.setAttribute('height', t); v.setAttribute('aria-hidden', 'true'); v.classList.add('signe');
  for (const [p, o] of [[OCTO, { fill: f, stroke: s === 'trier' ? c : 'none', 'stroke-width': 1.6 }], [d, { fill: s === 'absolu' ? c : 'none', stroke: c, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]]) { const x = document.createElementNS(N, 'path'); x.setAttribute('d', p); for (const [k, w] of Object.entries(o)) x.setAttribute(k, w); v.append(x); }
  return v;
}
// Le même signe, en image, pour la carte
export function imageSigne(s, t = 64) {
  const c = document.createElement('canvas'); c.width = c.height = t; const g = c.getContext('2d'), [f, e, d] = SIGNES[s]; g.scale(t / 32, t / 32);
  const o = new Path2D(OCTO), p = new Path2D(d); g.fillStyle = f; g.fill(o); g.strokeStyle = s === 'trier' ? e : '#ffffff'; g.lineWidth = 1.8; g.stroke(o); g.strokeStyle = e; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.stroke(p); if (s === 'absolu') { g.fillStyle = e; g.fill(p); }
  return g.getImageData(0, 0, t, t);
}
export function imageGroupe(s, t = 80) { const c = document.createElement('canvas'); c.width = c.height = t; const g = c.getContext('2d'); g.scale(t / 32, t / 32); const o = new Path2D(OCTO); const [f, e] = SIGNES[s]; g.fillStyle = f; g.fill(o); g.strokeStyle = s === 'trier' ? e : '#ffffff'; g.lineWidth = 1.6; g.stroke(o); return g.getImageData(0, 0, t, t); }
export function trait(d, t = 24) { const N = 'http://www.w3.org/2000/svg', v = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); for (const [k, w] of Object.entries({ viewBox: '0 0 24 24', width: t, height: t, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) v.setAttribute(k, w); p.setAttribute('d', d); v.append(p); return v; }
let fin;
export function bandeau(texte, { bouton, action, duree = 6000 } = {}) {
  const b = $('bandeau'); clearTimeout(fin); b.replaceChildren(el('p', {}, texte), ...(bouton ? [el('button', { onclick: () => { b.replaceChildren(); action(); } }, bouton)] : [])); if (duree) fin = setTimeout(() => b.replaceChildren(), duree);
}
// Une question avant un geste qui change beaucoup de choses. Rend vrai ou faux.
export function demander(titre, corps, oui) {
  return new Promise(r => { const d = el('dialog', { class: 'question', 'aria-label': titre }, el('h2', {}, titre), el('div', { class: 'corps' }, corps), el('div', { class: 'deux' }, el('button', { class: 'plein', onclick: () => d.close('oui') }, oui), el('button', { class: 'creux', onclick: () => d.close('') }, 'Ne rien changer'))); d.onclose = () => { d.remove(); r(d.returnValue === 'oui'); }; document.body.append(d); d.showModal(); });
}
export function choisir(titre, texte, choix) { return new Promise(r => { const d = el('dialog', { class: 'question', 'aria-label': titre }, el('h2', {}, titre), el('p', { class: 'corps' }, texte), choix.map(([k, t]) => el('button', { class: 'plein large', onclick: () => d.close(k) }, t))); d.onclose = () => { d.remove(); r(d.returnValue || null); }; document.body.append(d); d.showModal(); }); }
export const enMinutes = m => m === null || m === undefined ? '' : m < 1 ? 'ici' : m < 100 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}`;
export const moment = t => { const d = new Date(t), h = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' }).format(d).replace(/^0(\d)/, '$1').replace(':', ' h '); const j = new Date().toDateString() === d.toDateString(); return j ? 'aujourd’hui à ' + h : 'le ' + new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(d) + ' à ' + h; };
