// « Maintenant » : trois idées au plus, chacune avec sa raison et l'heure limite pour partir.
// Rien d'opaque : pas de note cachée, les raisons affichées sont les vraies.
import { etatA, heure, local, minutes } from './horaires.js';
import { leverCoucher } from './soleil.js';
export const VITESSE = 75; // mètres par minute
const m2 = (a, b) => { const k = 111320, x = (b[1] - a[1]) * k * Math.cos(a[0] * Math.PI / 180), y = (b[0] - a[0]) * k; return Math.hypot(x, y); };
export const marcheApprochee = (a, b) => Math.max(1, Math.round(m2(a, b) * 1.3 / VITESSE)); // en attendant les vraies rues : toujours marqué « environ »

function lumieres(h, jour, min, coucherMin) { // monument éclairé la nuit
  const e = h?.eclaire; if (!e) return null;
  if (e.mois) { const [a, b] = e.mois.split('>'), mj = jour.slice(5); if (!(a <= b ? mj >= a && mj <= b : mj >= a || mj <= b)) return null; }
  const de = e.de === 'coucher' ? coucherMin : minutes(e.de), a = minutes(e.a);
  return min < a ? { de, a, allume: min >= de } : null;
}
// contexte : { ici:[lat,lon], quand:Date, fuseau, pluie:bool, rdv:{dans:minutes, pos:[lat,lon]}, budget:euros }
export function proposer(lieux, statutDe, ctx, { marche = marcheApprochee, max = 3, rayon = 25 } = {}) {
  const { jour, min } = local(ctx.quand, ctx.fuseau), so = leverCoucher(ctx.quand, ...ctx.ici), cou = so.coucher ? local(so.coucher, ctx.fuseau).min : 1440, nuit = min >= cou, r = [];
  for (const l of lieux) {
    const s = statutDe(l.id); if (!l.pos || s === 'non' || s === 'vu') continue;
    const w = marche(ctx.ici, l.pos); if (w > rayon) continue;
    const lum = lumieres(l.horaires, jour, min + w, cou), mini = lum ? 15 : Math.min(l.duree || 30, 45);
    const e = lum && nuit ? { ouvert: true, jusqua: lum.a, confiance: etatA(l.horaires, ctx.quand, ctx.fuseau).confiance, lum } : etatA(l.horaires, new Date(+ctx.quand + w * 6e4), ctx.fuseau);
    if (e.ouvert === false || e.entreeFinie) continue;
    if (ctx.pluie && !l.abri) continue;
    if (ctx.budget !== undefined && l.prix?.plein > ctx.budget) continue;
    const limite = e.jusqua !== undefined ? Math.min(e.jusqua, e.derniere ?? 1e9) - mini - w : null;
    if (limite !== null && limite < min) continue;
    if (ctx.rdv && w + mini + marche(l.pos, ctx.rdv.pos) + 10 > ctx.rdv.dans) continue; // dix minutes de marge, toujours
    const reste = limite === null ? 1e9 : limite - min, presse = reste <= 90;
    const ordre = { absolu: 100, revoir: 60, voir: 50, trier: 20 }[s] + (presse ? 40 : 0) + (lum && nuit ? 15 : 0) - w * 1.5 - (e.ouvert === null ? 60 : 0);
    const raisons = [`à ${w} min à pied`];
    if (lum && nuit) raisons.push(`s’éteint à ${heure(lum.a)}`); else if (e.jusqua !== undefined) raisons.push(`ouvert jusqu’à ${heure(e.jusqua)}`); else if (e.libre) raisons.push('dehors, à toute heure'); else raisons.push('horaires pas vérifiés');
    if (s === 'absolu') raisons.push('tu l’as mis en « Absolument »'); else if (s === 'revoir') raisons.push('à revoir');
    if (ctx.pluie) raisons.push('à l’abri'); if (l.prix?.gratuit) raisons.push('gratuit');
    r.push({ id: l.id, nom: l.nom, minutes: w, partirAvant: limite === null ? null : heure(limite), presse, confiance: e.libre ? 'vérifié' : e.confiance, raisons, ordre });
  }
  return r.sort((a, b) => b.ordre - a.ordre || a.minutes - b.minutes).slice(0, max);
}
