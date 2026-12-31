// Ouvert ou pas, à n'importe quelle date, sans jamais affirmer ce qui n'est pas contrôlé.
// horaires = { type:'heures'|'dehors'|'inconnu', regles:[{du:'MM-JJ',au:'MM-JJ',jours:'lu-di',h:['09:30-18:00'],derniere:'17:30'}],
// Un créneau s'écrit '09:30-18:00', '19:00-02:30' (après minuit) ou '11:00-?' (fermeture inconnue).
//              feries:[{date:'MM-JJ',h:[]}], exceptions:[{date:'AAAA-MM-JJ',h:[...]}], eclaire:{de:'coucher'|'HH:MM',a:'22:00',mois:'12-01>01-06'}, source, vu:'AAAA-MM-JJ' }
const J = ['di', 'lu', 'ma', 'me', 'je', 've', 'sa'];
export const FRAIS = 45; // jours pendant lesquels un contrôle reste « vérifié »

export function local(date, fuseau) { // l'heure de la ville, pas celle du téléphone
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value]));
  const jour = `${p.year}-${p.month}-${p.day}`;
  return { jour, min: +p.hour * 60 + +p.minute, j: new Date(jour + 'T12:00:00Z').getUTCDay() };
}
export const minutes = h => { const [a, b] = h.split(':'); return +a * 60 + +b; };
export const heure = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const b = m % 60; return `${Math.floor(m / 60)} h${b ? ' ' + String(b).padStart(2, '0') : ''}`; };
const veille = j => new Date(Date.parse(j + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
const jourSemaine = j => new Date(j + 'T12:00:00Z').getUTCDay();
const dansPeriode = (mj, du, au) => !du || !au ? true : du <= au ? mj >= du && mj <= au : mj >= du || mj <= au;
function dansJours(j, s) {
  if (!s) return true;
  return s.split(',').some(x => { const [a, b] = x.trim().split('-'); const i = J.indexOf(a), k = b ? J.indexOf(b) : i, o = n => (n + 6) % 7; return o(i) <= o(k) ? o(j) >= o(i) && o(j) <= o(k) : o(j) >= o(i) || o(j) <= o(k); });
}
// les créneaux d'un jour, ou null si on ne sait pas
export function creneaux(h, jour) {
  if (!h || h.type === 'inconnu') return null;
  const ex = h.exceptions?.find(e => e.date === jour); if (ex) return { h: ex.h, derniere: ex.derniere, exact: true };
  const mj = jour.slice(5), fe = h.feries?.find(e => e.date === mj); if (fe) return fe.h ? { h: fe.h, derniere: fe.derniere } : null;
  const r = h.regles?.filter(x => dansPeriode(mj, x.du, x.au)); if (!r?.length) return null;
  const d = r.filter(x => dansJours(jourSemaine(jour), x.jours)); if (!d.length) return { h: [] };
  return { h: d.flatMap(x => x.h), derniere: d.map(x => x.derniere).filter(Boolean).pop() };
}
export function confiance(h, jour) {
  if (!h || h.type === 'inconnu' || !h.vu) return 'pas vérifié';
  const age = (Date.parse(jour) - Date.parse(h.vu)) / 864e5;
  return Math.abs(age) <= FRAIS ? 'vérifié' : 'à revérifier';
}
// { ouvert: true | false | null, jusqua, ouvre, derniere, confiance, texte }
export function etatA(h, date, fuseau) {
  if (h?.type === 'dehors') return { ouvert: true, confiance: 'vérifié', texte: 'Dehors, à toute heure', libre: true };
  const { jour, min } = local(date, fuseau), sur = confiance(h, jour), c = creneaux(h, jour);
  const lit = (l, dec) => (l || []).map(x => { const [d, f] = x.split('-'), a = minutes(d), b = f === '?' ? 1440 : minutes(f); return [a + dec, (b <= a ? b + 1440 : b) + dec, f === '?']; });
  const hier = creneaux(h, veille(jour)), ouverts = [...lit(hier?.h, -1440).filter(x => x[1] > 0), ...lit(c?.h, 0)];
  const la = ouverts.find(x => min >= x[0] && min < x[1]);
  if (la?.[2]) return { ouvert: true, confiance: 'pas vérifié', texte: 'Ouvert, heure de fermeture inconnue' };
  if (la) { const der = c?.derniere ? minutes(c.derniere) : null; return { ouvert: true, jusqua: la[1], reste: la[1] - min, derniere: der, entreeFinie: der !== null && min > der, confiance: sur, texte: `Ouvert jusqu’à ${heure(la[1])}` }; }
  if (!c) return { ouvert: null, confiance: 'pas vérifié', texte: 'Horaires pas vérifiés pour cette date' };
  const suite = ouverts.find(x => x[0] > min);
  return suite ? { ouvert: false, ouvre: suite[0], confiance: sur, texte: `Ouvre à ${heure(suite[0])}` } : { ouvert: false, confiance: sur, texte: c.h.length ? 'Fermé pour aujourd’hui' : 'Fermé ce jour-là' };
}
