import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from './index.mjs';
import pages from './share-pages.json' with { type: 'json' };

let root, server, origin;

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'larps-share-'));
  await cp('src/index.html', join(root, 'index.html'));
  await cp('public', root, { recursive: true });
  server = createAppServer({ root, loadVenues: async () => ({ venues: [] }) });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (root) await rm(root, { recursive: true, force: true });
});

const get = (path, options) => fetch(origin + path, options);
const meta = (html, attribute, key) =>
  html.match(new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"[^>]*>`))?.[1];

test('every public route returns direct crawler-ready metadata and its own PNG', async () => {
  const routes = ['/', '/venues', '/about', '/projects', '/contact'];
  assert.deepEqual(Object.keys(pages).sort(), routes.sort());
  const images = new Set();
  for (const route of routes) {
    const response = await get(route, { headers: { 'User-Agent': 'facebookexternalhit/1.1' } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    const html = await response.text();
    assert.equal(meta(html, 'property', 'og:url'), 'https://larps.dk' + route);
    assert.equal(meta(html, 'property', 'og:title'), pages[route].title);
    assert.equal(meta(html, 'name', 'twitter:title'), pages[route].title);
    assert.equal(meta(html, 'name', 'twitter:card'), 'summary_large_image');
    assert.ok(meta(html, 'property', 'og:description'));
    assert.equal(meta(html, 'name', 'description'), meta(html, 'property', 'og:description'));
    assert.equal(meta(html, 'property', 'og:locale'), 'da_DK');
    assert.equal(meta(html, 'property', 'og:image:width'), '1200');
    assert.equal(meta(html, 'property', 'og:image:height'), '630');
    assert.ok(meta(html, 'property', 'og:image:alt'));
    assert.equal((html.match(/<meta name="description"/g) ?? []).length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="https://larps.dk${route}">`));
    assert.ok(html.includes('<larp-root>'));
    if (route === '/venues') {
      assert.doesNotMatch(html, /Danmark og Norden/);
      assert.doesNotMatch(pages[route].caption.join(' '), /Danmark og Norden/);
    }
    const image = meta(html, 'property', 'og:image');
    assert.equal(image, 'https://larps.dk/assets/share/' + pages[route].image + '.png?v=' + (route === '/venues' ? 3 : 2));
    assert.equal(meta(html, 'name', 'twitter:image'), image);
    images.add(image);
    const asset = await get(new URL(image).pathname);
    assert.equal(asset.status, 200);
    assert.equal(asset.headers.get('content-type'), 'image/png');
    const png = Buffer.from(await asset.arrayBuffer());
    assert.equal(png.subarray(12, 16).toString(), 'IHDR');
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
    assert.ok(png.length < 512 * 1024);
    assert.deepEqual(png, await readFile(join('public', new URL(image).pathname)));
  }
  assert.equal(images.size, routes.length);
});

test('queries, trailing slashes, index.html and supplied host do not change canonical metadata', async () => {
  for (const [path, canonical] of [['/venues/?utm_source=chat', '/venues'], ['/index.html', '/']]) {
    const response = await get(path, { headers: { Host: 'untrusted.invalid' } });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(meta(html, 'property', 'og:url'), 'https://larps.dk' + canonical);
    assert.ok(!html.includes('untrusted.invalid'));
  }
  const head = await get('/venues/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('old project URLs redirect to the canonical shareable projects page', async () => {
  for (const oldPath of ['/current-projects', '/previous-projects']) {
    const response = await get(oldPath + '/?utm_source=old', { redirect: 'manual' });
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), '/projects?utm_source=old');
    const current = await get(oldPath);
    assert.equal(current.status, 200);
    assert.equal(meta(await current.text(), 'property', 'og:url'), 'https://larps.dk/projects');
  }
  assert.equal((await get('/assets/share/archive.png')).status, 404);
});

test('unknown pages are 404 and noindex; static assets and venue API keep their behavior', async () => {
  const response = await get('/not-a-page');
  const html = await response.text();
  assert.equal(response.status, 404);
  assert.equal(meta(html, 'name', 'robots'), 'noindex');
  assert.equal(meta(html, 'property', 'og:image'), undefined);
  assert.ok(html.includes('<larp-root>'));
  const api = await get('/api/venues');
  assert.equal(api.status, 200);
  assert.equal(api.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await api.json(), { venues: [] });
  assert.equal((await get('/assets/share/missing.png')).status, 404);
  assert.equal((await get('/api/missing')).status, 404);
  assert.equal((await get('/contact', { method: 'POST' })).status, 405);
});

test('sitemap lists only canonical pages and robots advertises it', async () => {
  const sitemap = await get('/sitemap.xml', { headers: { Host: 'untrusted.invalid' } });
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get('content-type'), /^application\/xml/);
  const xml = await sitemap.text();
  assert.match(xml, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  const urls = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), match => match[1]);
  assert.deepEqual(urls.sort(), Object.keys(pages).map(route => 'https://larps.dk' + route).sort());
  assert.doesNotMatch(xml, /lastmod/);
  const robots = await get('/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(robots.headers.get('content-type'), /^text\/plain/);
  assert.equal(await robots.text(), 'Sitemap: https://larps.dk/sitemap.xml\n');
  for (const path of ['/sitemap.xml', '/robots.txt']) {
    const head = await get(path, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
  }
});

test('the approved brand icons are available to browser tabs and home-screen bookmarks', async () => {
  const page = await get('/');
  const html = await page.text();
  const brand = '/assets/brand/connected-stories-v1';
  assert.ok(html.includes(`href="${brand}/favicon.ico"`));
  assert.ok(html.includes(`href="${brand}/favicon.svg"`));
  assert.ok(html.includes(`href="${brand}/apple-touch-icon.png"`));
  const icon = await get(brand + '/favicon.ico');
  assert.equal(icon.headers.get('content-type'), 'image/x-icon');
  const ico = Buffer.from(await icon.arrayBuffer());
  assert.equal(ico.readUInt16LE(2), 1); // ICO format.
  assert.equal(ico.readUInt16LE(4), 4); // Four conventional resolutions.
  const svg = await get(brand + '/favicon.svg');
  assert.equal(svg.headers.get('content-type'), 'image/svg+xml');
  assert.match(await svg.text(), /viewBox="0 0 64 64"/);
  const touch = await get(brand + '/apple-touch-icon.png');
  assert.equal(touch.headers.get('content-type'), 'image/png');
  const png = Buffer.from(await touch.arrayBuffer());
  assert.equal(png.readUInt32BE(16), 180);
  assert.equal(png.readUInt32BE(20), 180);
  const mark = await get(brand + '/larps-icon.svg');
  assert.equal(mark.headers.get('content-type'), 'image/svg+xml');
  const emblem = await mark.text();
  assert.match(emblem, /Connected Stories Emblem/);
  assert.match(emblem, /fill="#233342"/);
  assert.match(emblem, /fill="#B5651D"/);
  assert.match(emblem, /fill="#6A7F74"/);
  for (const path of ['/larps-icon.svg', '/favicon.svg', '/favicon.ico', '/apple-touch-icon.png']) {
    const legacy = await get(path);
    const current = await get(brand + path);
    assert.equal(legacy.status, 200);
    assert.equal(legacy.headers.get('content-type'), current.headers.get('content-type'));
    assert.deepEqual(await legacy.arrayBuffer(), await current.arrayBuffer());
  }
});
