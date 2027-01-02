import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createVenueLoader } from './venues.mjs';
import { renderShareHtml, resolveSharePage, renderSitemap, renderRobots } from './share.mjs';

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.geojson': 'application/geo+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

// Keep historical root-level icon URLs usable for old pages and implicit favicon requests.
const legacyBrandIcons = new Set(['/larps-icon.svg', '/favicon.svg', '/favicon.ico', '/apple-touch-icon.png']);
const brandPath = '/assets/brand/connected-stories-v1';
// Keep the dynamic directory client-only: its data must never be embedded at build time.
const staticPages = new Set(['/', '/about', '/projects', '/contact']);

export function createAppServer({
  root = resolve(process.env.STATIC_ROOT ?? 'dist'),
  loadVenues = createVenueLoader({ id: process.env.VENUE_SHEET_ID, demo: process.env.VENUE_DEMO === '1' }),
} = {}) {
  const index = resolve(root, 'index.html');
  const clientShell = resolve(root, 'index.csr.html');
  const generatedHtml = new Set([clientShell, ...Array.from(staticPages, route => resolve(root, '.' + route, 'index.html'))]);
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const send = (status, type, content, cache = 'no-cache') => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': cache });
      res.end(req.method === 'HEAD' ? undefined : content);
    };
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'text/plain', 'Method not allowed');
    const requestUrl = new URL(req.url, 'http://localhost');
    const path = requestUrl.pathname;
    if (path === '/sitemap.xml') return send(200, 'application/xml; charset=utf-8', renderSitemap());
    if (path === '/robots.txt') return send(200, 'text/plain; charset=utf-8', renderRobots());
    if (['/current-projects', '/previous-projects'].includes(path.replace(/\/+$/, ''))) {
      res.setHeader('Location', '/projects' + requestUrl.search);
      return send(308, 'text/plain', 'Moved to /projects');
    }
    if (path === '/api/venues') {
      try { return send(200, mime['.json'], JSON.stringify(await loadVenues()), 'no-store'); }
      catch { return send(503, mime['.json'], JSON.stringify({ error: 'directory_unavailable' }), 'no-store'); }
    }
    if (path.startsWith('/api/')) return send(404, mime['.json'], '{}');
    try {
      const { page, route } = resolveSharePage(path);
      if (page) {
        const source = staticPages.has(route)
          ? (route === '/' ? index : resolve(root, '.' + route, 'index.html'))
          : clientShell;
        return send(200, mime['.html'], renderShareHtml(await readFile(source, 'utf8'), path));
      }
      // Angular's output files are internal implementation details, not extra canonical pages.
      if (path === '/index.csr.html') return send(404, 'text/plain', 'Not found');
      if (path.endsWith('/index.html') && staticPages.has(path.slice(0, -11))) {
        res.setHeader('Location', path.slice(0, -11) + requestUrl.search);
        return send(308, 'text/plain', 'Moved to canonical page');
      }
      const assetPath = legacyBrandIcons.has(path) ? brandPath + path : path;
      const file = resolve(root, '.' + decodeURIComponent(assetPath));
      if (file !== root && !file.startsWith(root + sep)) return send(404, 'text/plain', 'Not found');
      if (!(await stat(file).catch(() => null))?.isFile()) {
        if (extname(file) || path.startsWith('/assets/') || path.startsWith('/fonts/')) return send(404, 'text/plain', 'Not found');
        return send(404, mime['.html'], renderShareHtml(await readFile(clientShell, 'utf8'), path));
      }
      // Do not leak build-generated HTML through encoded path variants.
      if (generatedHtml.has(file)) return send(404, 'text/plain', 'Not found');
      return send(200, mime[extname(file)] ?? 'application/octet-stream', await readFile(file));
    } catch { return send(404, 'text/plain', 'Not found'); }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  createAppServer().listen(Number(process.env.PORT ?? 80), '0.0.0.0');
}
