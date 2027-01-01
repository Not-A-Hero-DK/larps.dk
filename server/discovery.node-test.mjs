import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from './index.mjs';
import pages from './share-pages.json' with { type: 'json' };

test('publishes the canonical sitemap and robots reference without exposing venue data or changing 404s', async () => {
  const root = await mkdtemp(join(tmpdir(), 'larps-discovery-'));
  await writeFile(join(root, 'index.html'), '<html><head><title>LARPs.dk</title></head><body><larp-root></larp-root></body></html>');
  const server = createAppServer({ root, loadVenues: async () => { throw new Error('No venue data required'); } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const sitemap = await fetch(origin + '/sitemap.xml', { headers: { Host: 'untrusted.invalid' } });
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get('content-type'), /^application\/xml/);
    const xml = await sitemap.text();
    assert.match(xml, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
    const urls = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), match => match[1]);
    assert.deepEqual(urls.sort(), Object.keys(pages).map(route => 'https://larps.dk' + route).sort());
    assert.equal(urls.length, 5);
    assert.doesNotMatch(xml, /untrusted\.invalid|current-projects|previous-projects|\/api\/|\/en\/|lastmod/);
    for (const url of urls) {
      const page = await fetch(origin + new URL(url).pathname);
      assert.equal(page.status, 200);
      assert.ok((await page.text()).includes(`<link rel="canonical" href="${url}">`));
    }
    const robots = await fetch(origin + '/robots.txt');
    assert.equal(robots.status, 200);
    assert.match(robots.headers.get('content-type'), /^text\/plain/);
    assert.equal(await robots.text(), 'Sitemap: https://larps.dk/sitemap.xml\n');
    for (const path of ['/sitemap.xml', '/robots.txt']) {
      const head = await fetch(origin + path, { method: 'HEAD' });
      assert.equal(head.status, 200);
      assert.equal(await head.text(), '');
    }
    const missing = await fetch(origin + '/unlisted-route');
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /<meta name="robots" content="noindex">/);
    assert.equal((await fetch(origin + '/sitemap-other.xml')).status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  }
});
