// Le soleil, calculé dans le téléphone, sans réseau, pour n'importe quelle date et n'importe quelle ville.
const R = Math.PI / 180, J1970 = 2440588, J2000 = 2451545, OB = 23.4397 * R;
const jours = d => d.valueOf() / 864e5 - 0.5 + J1970 - J2000;
const anomalie = d => (357.5291 + 0.98560028 * d) * R;
const longitude = M => M + (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) * R + 102.9372 * R + Math.PI;
const decl = L => Math.asin(Math.sin(OB) * Math.sin(L));
const asc = L => Math.atan2(Math.sin(L) * Math.cos(OB), Math.cos(L));
export function position(date, lat, lon) { // azimut depuis le nord, dans le sens des aiguilles ; hauteur en degrés
  const lw = -lon * R, phi = lat * R, d = jours(date), L = longitude(anomalie(d)), H = (280.16 + 360.9856235 * d) * R - lw - asc(L), D = decl(L);
  const h = Math.asin(Math.sin(phi) * Math.sin(D) + Math.cos(phi) * Math.cos(D) * Math.cos(H));
  const a = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(D) * Math.cos(phi));
  return { hauteur: h / R, azimut: (a / R + 180 + 360) % 360 };
}
export function leverCoucher(date, lat, lon, hauteur = -0.833) {
  const lw = -lon * R, phi = lat * R, d = jours(date), n = Math.round(d - 0.0009 - lw / (2 * Math.PI)), ds = 0.0009 + lw / (2 * Math.PI) + n, M = anomalie(ds), L = longitude(M), D = decl(L);
  const transit = x => J2000 + x + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L), midi = transit(ds);
  const c = (Math.sin(hauteur * R) - Math.sin(phi) * Math.sin(D)) / (Math.cos(phi) * Math.cos(D)); if (Math.abs(c) > 1) return { lever: null, coucher: null };
  const set = transit(0.0009 + (Math.acos(c) + lw) / (2 * Math.PI) + n), v = j => new Date((j + 0.5 - J1970) * 864e5);
  return { lever: v(midi - (set - midi)), coucher: v(set) };
}
// Quand la façade est au soleil. facade = direction vers laquelle elle regarde, en degrés depuis le nord (est = 90).
// mini = hauteur du soleil au-dessus des toits d'en face, à régler selon la rue.
export function facadeAuSoleil(jour, lat, lon, facade, { mini = 8, pas = 5 } = {}) {
  const t0 = Date.parse(jour + 'T00:00:00Z') - lon / 15 * 36e5, r = []; let c = null;
  for (let m = 0; m <= 1440; m += pas) {
    const t = new Date(t0 + m * 6e4), s = position(t, lat, lon), e = Math.abs((s.azimut - facade + 540) % 360 - 180), ok = s.hauteur >= mini && e < 80;
    if (ok && !c) c = [t, t]; else if (ok) c[1] = t; else if (c) { r.push(c); c = null; }
  }
  if (c) r.push(c); return r.filter(x => x[1] - x[0] >= 15 * 6e4);
}
