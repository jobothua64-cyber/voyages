import test from 'node:test';
import assert from 'node:assert/strict';
import { releve, heure } from '../app/service/meteo.js';
const rep = (j, ok = true, status = 200) => ({ ok, status, json: async () => j });
const om = { current: { time: 1798718400, temperature_2m: 12.4, precipitation: 0.2 } }; // 31/12/2026 12 h UTC
const h = n => new Date(Math.floor(Date.now() / 36e5) * 36e5 + n * 36e5).toISOString();
const met = { properties: { timeseries: [-1, 0, 1].map(n => ({ time: h(n), data: { instant: { details: { air_temperature: 10 + n } }, next_1_hours: { details: { precipitation_amount: 0 } } } })) } };
const service = (a, b) => { const vus = []; return { vus, chercher: async (u, o) => { vus.push([u, o]); const f = u.includes('open-meteo') ? a : b; return typeof f === 'function' ? f() : f; } }; };

test('le premier service suffit quand il répond, avec son heure', async () => {
  const s = service(rep(om), rep(met)), m = await releve(41.40369, 2.17433, s);
  assert.equal(m.service, 'Open-Meteo'); assert.equal(m.temperature, 12.4); assert.equal(m.pluie, 0.2); assert.equal(s.vus.length, 1);
  assert.equal(heure(m.quand, 'Europe/Madrid'), '13 h');
});
test('le cas réel du 31 décembre : quota de la connexion épuisé, le second prend le relais', async () => {
  for (const [ok, status] of [[false, 429], [true, 200]]) {
    const s = service(rep({ reason: 'Daily API request limit exceeded. Please try again tomorrow.', error: true }, ok, status), rep(met)), m = await releve(41.39, 2.17, s);
    assert.equal(m.service, 'MET Norvège'); assert.equal(m.temperature, 10, 'l’heure en cours, pas la précédente ni la suivante'); assert.match(m.rates[0], /limit/);
  }
});
test('service coupé, page d’erreur ou réponse incomplète : le second prend le relais', async () => {
  for (const panne of [() => { throw new TypeError('Failed to fetch'); }, () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token u'); } }), rep({}), rep({ current: {} })]) {
    assert.equal((await releve(41.39, 2.17, service(panne, rep(met)))).service, 'MET Norvège');
  }
});
test('un service qui traîne : le second part vite, sans attendre la fin', async () => {
  const t = Date.now(), m = await releve(41.39, 2.17, { ...service(() => new Promise(() => {}), rep(met)), patience: .05, secondes: .4 });
  assert.equal(m.service, 'MET Norvège'); assert.ok(Date.now() - t < 300); assert.match(m.rates[0], /tarde/);
});
test('le premier répond en retard, avant le second : il gagne quand même', async () => {
  const plus = (ms, v) => () => new Promise(r => setTimeout(() => r(v), ms)), m = await releve(41.39, 2.17, { ...service(plus(80, rep(om)), plus(300, rep(met))), patience: .03 });
  assert.equal(m.service, 'Open-Meteo'); assert.equal(m.temperature, 12.4);
});
test('le premier répond vite : le second n’est jamais dérangé', async () => {
  const s = service(rep(om), rep(met)); await releve(41.39, 2.17, { ...s, patience: .03 }); await new Promise(r => setTimeout(r, 80));
  assert.equal(s.vus.length, 1);
});
test('les deux en panne : une phrase en français, la raison à part', async () => {
  await assert.rejects(releve(41.39, 2.17, service(rep({}, false, 500), rep({}, false, 403))), e => { assert.match(e.message, /^Aucun service météo ne répond/); assert.equal(e.rates.length, 2); assert.match(e.rates[1], /403/); return true; });
});
test('la position part arrondie, sans en-tête ajouté', async () => {
  const s = service(rep({}, false, 429), rep(met)); await releve(41.403691234, 2.174331234, s);
  for (const [u, o] of s.vus) { assert.doesNotMatch(u, /\d\.\d{3,}/); assert.equal(o.headers, undefined); }
});
