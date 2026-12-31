// Le viseur : où regarde le téléphone, et ce qu'il y a devant. Position + boussole, aucun réseau.
const R = Math.PI / 180, ROSE = ['le nord', 'le nord-est', 'l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest'];
export function distance(a, b) { const x = (b[1] - a[1]) * R * Math.cos((a[0] + b[0]) / 2 * R), y = (b[0] - a[0]) * R; return Math.hypot(x, y) * 6371008; }
export function cap(a, b) { // de a vers b, en degrés depuis le nord
  const f = a[0] * R, g = b[0] * R, d = (b[1] - a[1]) * R;
  return (Math.atan2(Math.sin(d) * Math.cos(g), Math.cos(f) * Math.sin(g) - Math.sin(f) * Math.cos(g) * Math.cos(d)) / R + 360) % 360;
}
export const ecart = (a, b) => ((b - a + 540) % 360) - 180; // négatif : à gauche
export const vers = c => ROSE[Math.round(c / 45) % 8];
export function cote(e) { const a = Math.abs(e); return a <= 15 ? 'devant toi' : a <= 60 ? (e < 0 ? 'un peu à gauche' : 'un peu à droite') : a <= 135 ? (e < 0 ? 'à ta gauche' : 'à ta droite') : 'derrière toi'; }
// Les lieux dans la direction visée. Un bâtiment proche prend plus de place dans l'image qu'un bâtiment loin.
export function viser(ici, direction, lieux, { flou = 15, max = 600, taille = 25 } = {}) {
  const r = [];
  for (const l of lieux) {
    if (!l.pos) continue;
    const d = distance(ici, l.pos); if (d > (l.haut ? max * 6 : max)) continue;
    const e = ecart(direction, cap(ici, l.pos)), demi = Math.atan2(l.taille || taille, Math.max(d, 1)) / R, trop = Math.abs(e) - demi;
    if (trop > flou) continue;
    r.push({ id: l.id, nom: l.nom, metres: Math.round(d), ecart: Math.round(e), ou: cote(e), sur: Math.max(0, trop) <= 5, ordre: Math.max(0, trop) * 12 + d * .25 });
  }
  return r.sort((a, b) => a.ordre - b.ordre);
}
