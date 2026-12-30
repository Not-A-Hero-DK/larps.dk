import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, readDirectory, createVenueLoader } from './venues.mjs';

const header = 'Navn,hjemmeside,Geografi,Placering,Google maps link,antal overnattende,Ekstra overnattende,Opdeling,Udendørs areal (m2),scenarier tidligere kørt her.,"Personer, der kender lokationen.",mad/køkken,Rengøring,Kørestolsvenlig?,andre noter.,Links til billeder/video,Andre links,Tilføjet til hjemmeside';
const id = 'private-example-id-not-real';
const rows = header + '\nExample,https://example.test,MIdtjylland,Demo,"https://www.google.com/maps/place/X/@56.1,10.2,12z",100?,0,Hall,?,,Sensitive name,Kitchen,Cleaning,Delvist,secret@example.test,https://example.test/image,https://docs.google.com/spreadsheets/d/' + id + ',';
const legend = 'Midtjyll,Beskrivelse,,Geografi,Opdeling\nNavn,Venue,,Midtjylland,Hall\nPersoner,Private acquaintance,,,';

test('parses quoted CSV and strips BOM without splitting commas, quotes or multiline notes', () => {
  assert.deepEqual(parseCsv('\uFEFFx,y\r\n"one, two","a ""quote""\nnext"'), [['x','y'],['one, two','a "quote"\nnext']]);
});
test('both schemas, regions, uncertain capacity, approximate point and privacy handling', () => {
  const data = readDirectory(rows, legend, id);
  const venue = data.venues[0];
  assert.equal(venue.region, 'Midtjylland');
  assert.equal(venue.beds, '100?');
  assert.deepEqual(venue.coordinates, { lat: 56.1, lng: 10.2, approximate: true });
  assert.equal(venue.notes, '[contact withheld]');
  assert.equal(venue.linkFields.links.length, 0);
  assert(!JSON.stringify(data).includes('Sensitive name'));
  assert(!JSON.stringify(data).includes(id));
  assert.deepEqual(data.legend, [{ label: 'Navn', description: 'Venue' }]);
  assert.throws(() => readDirectory('Wrong', legend), /schema/);
});
test('live loader uses server-side read-only fixed source, checks both tabs and caches sanitized data', async () => {
  const calls = [];
  const request = async (url, options) => {
    calls.push([url.searchParams.get('gid'), options.method]);
    return new Response(url.searchParams.get('gid') === '0' ? rows : legend, { headers: { 'content-type': 'text/csv' } });
  };
  const loader = createVenueLoader({ id, request });
  const first = await loader();
  assert.equal(first.demo, false);
  assert.equal(first.venues.length, 1);
  assert.equal((await loader()).fetchedAt, first.fetchedAt);
  assert.deepEqual(calls, [['0','GET'],['1649204477','GET']]);
  await assert.rejects(() => createVenueLoader({ id: '' })(), /not configured/);
});

test('temporary outages only serve a stale snapshot for five minutes after the last successful fetch', async () => {
  let time = 0, outage = false;
  const loader = createVenueLoader({ id, now: () => time, request: async url =>
    outage ? new Response(null, { status: 503 }) :
      new Response(url.searchParams.get('gid') === '0' ? rows : legend, { headers: { 'content-type': 'text/csv' } }) });
  assert.equal((await loader()).stale, false);
  outage = true;
  time = 60_000;
  assert.equal((await loader()).stale, true);
  time = 299_999;
  assert.equal((await loader()).stale, true);
  time = 300_000;
  await assert.rejects(loader, /unavailable/);
  outage = false;
  assert.equal((await loader()).stale, false);
});

test('access denial or schema drift clears the previous snapshot, even during a simultaneous outage', async () => {
  let time = 0, mode = 'ok';
  const loader = createVenueLoader({ id, now: () => time, request: async url => {
    const isVenue = url.searchParams.get('gid') === '0';
    if (mode === 'denied') return new Response(null, { status: isVenue ? 503 : 403 });
    if (mode === 'outage') return new Response(null, { status: 503 });
    return new Response(mode === 'schema' && isVenue ? 'Unexpected' : isVenue ? rows : legend,
      { headers: { 'content-type': 'text/csv' } });
  } });
  for (const errorMode of ['denied', 'schema']) {
    mode = 'ok';
    assert.equal((await loader()).venues.length, 1);
    time += 60_000;
    mode = errorMode;
    await assert.rejects(loader, /unavailable/);
    mode = 'outage';
    await assert.rejects(loader, /unavailable/);
  }
});

test('a removed venue is not restored by a later temporary outage', async () => {
  let time = 0, currentRows = rows, outage = false;
  const loader = createVenueLoader({ id, now: () => time, request: async url =>
    outage ? new Response(null, { status: 503 }) :
      new Response(url.searchParams.get('gid') === '0' ? currentRows : legend, { headers: { 'content-type': 'text/csv' } }) });
  assert.equal((await loader()).venues.length, 1);
  currentRows = header;
  time += 60_000;
  assert.equal((await loader()).venues.length, 0);
  outage = true;
  time += 60_000;
  const stale = await loader();
  assert.equal(stale.stale, true);
  assert.equal(stale.venues.length, 0);
});
