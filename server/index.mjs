import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createVenueLoader } from './venues.mjs';

const root = resolve(process.env.STATIC_ROOT ?? 'dist');
const loadVenues = createVenueLoader({ id: process.env.VENUE_SHEET_ID, demo: process.env.VENUE_DEMO === '1' });
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.geojson': 'application/geo+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const send = (status, type, content, cache = 'no-cache') => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': cache });
    res.end(req.method === 'HEAD' ? undefined : content);
  };
  if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'text/plain', 'Method not allowed');
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/api/venues') {
    try { return send(200, mime['.json'], JSON.stringify(await loadVenues()), 'no-store'); }
    catch { return send(503, mime['.json'], JSON.stringify({ error: 'directory_unavailable' }), 'no-store'); }
  }
  if (path.startsWith('/api/')) return send(404, mime['.json'], '{}');
  try {
    let file = resolve(root, '.' + decodeURIComponent(path));
    if (file !== root && !file.startsWith(root + sep)) return send(404, 'text/plain', 'Not found');
    if (!(await stat(file).catch(() => null))?.isFile()) {
      if (extname(file) || path.startsWith('/assets/') || path.startsWith('/fonts/')) return send(404, 'text/plain', 'Not found');
      file = resolve(root, 'index.html');
    }
    return send(200, mime[extname(file)] ?? 'application/octet-stream', await readFile(file));
  } catch { return send(404, 'text/plain', 'Not found'); }
}).listen(Number(process.env.PORT ?? 80), '0.0.0.0');
