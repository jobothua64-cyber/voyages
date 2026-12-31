// Petit serveur pour essayer l'appli ici : node essais/serveur.mjs [port]. Il envoie des morceaux de fichier comme GitHub Pages.
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const RACINE = fileURLToPath(new URL('..', import.meta.url)), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
export function serveur({ port = 8080, racine = RACINE, panne = () => false } = {}) {
  let n = 0;
  return new Promise(ok => { const s = createServer((q, r) => {
    if (panne(q, ++n)) { q.socket.destroy(); return; }
    let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html';
    const f = join(racine, p); let t; try { t = statSync(f); if (!t.isFile() || !f.startsWith(racine)) throw 0; } catch { r.writeHead(404); r.end('absent'); return; }
    const h = { 'content-type': T[extname(f)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache' }, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || '');
    if (m) { const a = +m[1], b = Math.min(m[2] ? +m[2] : t.size - 1, t.size - 1); if (a >= t.size) { r.writeHead(416, { 'content-range': `bytes */${t.size}` }); r.end(); return; } r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${t.size}`, 'content-length': b - a + 1 }); createReadStream(f, { start: a, end: b }).pipe(r); }
    else { r.writeHead(200, { ...h, 'content-length': t.size }); createReadStream(f).pipe(r); }
  }).listen(port, () => ok(s)); });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = +(process.argv[2] || 8080); await serveur({ port: p }); console.log('http://localhost:' + p + '/'); }
