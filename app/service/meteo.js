// La météo de l'instant, par deux services gratuits et sans clé.
// Open-Meteo limite les demandes par connexion, et en 4G beaucoup de téléphones partagent la même : quand il refuse, MET Norvège prend le relais.
// Règles de MET Norvège : demande simple, sans en-tête ajouté, quatre décimales au plus, citer la source. https://docs.api.met.no/doc/TermsOfService
// La position part arrondie à deux décimales, environ un kilomètre. Rend toujours l'heure et le nom du service.
const SERVICES = [
  { nom: 'Open-Meteo', cache: 'no-store', url: (a, b) => `https://api.open-meteo.com/v1/forecast?latitude=${a}&longitude=${b}&current=temperature_2m,precipitation&timeformat=unixtime`,
    lis: j => ({ temperature: j.current.temperature_2m, pluie: j.current.precipitation, quand: new Date(j.current.time * 1000) }) },
  { nom: 'MET Norvège', cache: 'default', url: (a, b) => `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${a}&lon=${b}`,
    lis: j => { const t = j.properties.timeseries, d = Date.now(), e = t.filter(x => Date.parse(x.time) <= d).pop() || t[0]; return { temperature: e.data.instant.details.air_temperature, pluie: e.data.next_1_hours?.details?.precipitation_amount ?? null, quand: new Date(e.time) }; } }
];
export async function releve(lat, lon, { chercher = fetch, secondes = 10 } = {}) {
  const a = lat.toFixed(2), b = lon.toFixed(2), rates = [];
  for (const s of SERVICES) {
    let fin;
    try {
      const trop = new Promise((_, x) => { fin = setTimeout(() => x(new Error('trop long')), secondes * 1000); });
      const r = await Promise.race([chercher(s.url(a, b), { cache: s.cache }), trop]), j = await Promise.race([r.json(), trop]);
      if (!r.ok || j.error) throw new Error(j.reason || 'réponse ' + r.status);
      const m = s.lis(j); if (!Number.isFinite(m.temperature) || Number.isNaN(+m.quand)) throw new Error('réponse incomplète');
      return { ...m, service: s.nom, rates };
    } catch (e) { rates.push(`${s.nom} : ${e?.message || e}`); } finally { clearTimeout(fin); }
  }
  throw Object.assign(new Error('Aucun service météo ne répond. Vérifie le réseau et relance.'), { rates });
}
export const heure = (quand, fuseau) => new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit', timeZone: fuseau }).format(quand).replace(/^0(\d)/, '$1').replace(':', ' h ').replace(' h 00', ' h');
