import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, readDirectory, createVenueLoader } from './venues.mjs';
import { createAppServer } from './index.mjs';

const header = 'Navn,hjemmeside,Geografi,Placering,Google maps link,antal overnattende,Ekstra overnattende,Opdeling,Udendørs areal (m2),scenarier tidligere kørt her.,"Personer, der kender lokationen.",mad/køkken,Rengøring,Kørestolsvenlig?,andre noter.,Links til billeder/video,Andre links,Tilføjet til hjemmeside';
const id = 'private-example-id-not-real';
const rows = header + '\nExample,https://example.test,MIdtjylland,Demo,"https://www.google.com/maps/place/X/@56.1,10.2,12z",100?,0,Hall,?,,Sensitive name,Kitchen,Cleaning,Delvist,secret@example.test,https://example.test/image,https://docs.google.com/spreadsheets/d/' + id + ',';
// Both sequences reflect the original and the current source header. Only fake data follows.
const currentHeader = 'Navn,Hjemmeside,Geografi,Placering,Google maps link,Antal overnattende,Ekstra overnattende,Opdeling,Udendørs areal (m2),Scenarier tidligere kørt her,"Personer, der kender lokationen",mad/køkken,Rengøring,Kørestolsvenlig?,Andre noter,Links til billeder/video,Andre links';
const currentRows = rows.replace(header, currentHeader).slice(0, -1);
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
test('accepts both known header versions and mixed known aliases without leaking legacy metadata', () => {
  const legacyWithMetadata = rows + 'Internal marker';
  const currentWithEmptyTrailingColumns = currentHeader + ',,,' + currentRows.slice(currentHeader.length) + ',,,';
  const mixed = legacyWithMetadata.replace('scenarier tidligere kørt her.', 'scenarier tidligere kørt her');
  const expected = readDirectory(currentRows, legend, id);
  for (const csv of [legacyWithMetadata, currentWithEmptyTrailingColumns, mixed]) {
    const data = readDirectory(csv, legend, id);
    assert.deepEqual(data, expected);
    assert.equal(data.venues[0].listed, '');
    assert(!JSON.stringify(data).includes('Sensitive name'));
    assert(!JSON.stringify(data).includes('Internal marker'));
  }
});

test('rejects unknown, missing, duplicate and reordered mandatory headers and unexpected extra headers', () => {
  const columns = parseCsv(currentHeader)[0];
  const csv = values => values.map(value => '"' + value + '"').join(',');
  const changed = (index, label) => columns.map((value, i) => i === index ? label : value);
  const reordered = [...columns];
  [reordered[10], reordered[11]] = [reordered[11], reordered[10]];
  for (const invalid of [
    changed(9, 'Unknown'), changed(10, ''), changed(10, columns[11]), reordered,
    columns.filter((_, i) => i !== 10), [...columns, 'Unknown'], [...columns, '', 'Unexpected'],
  ]) assert.throws(() => readDirectory(csv(invalid), legend, id), /Unexpected venue schema/);
});

test('public API serves current schema, then fails closed on a shifted private column', async (t) => {
  let time = 0, venueCsv = currentRows;
  const loadVenues = createVenueLoader({ id, now: () => time, request: async url =>
    new Response(url.searchParams.get('gid') === '0' ? venueCsv : legend,
      { headers: { 'content-type': 'text/csv' } }) });
  const server = createAppServer({ loadVenues });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/venues';
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const data = await response.json();
  assert.equal(data.venues.length, 1);
  assert.equal(data.venues[0].listed, '');
  assert(!JSON.stringify(data).includes('Sensitive name'));
  assert(!JSON.stringify(data).includes(id));
  venueCsv = currentRows.replace('"Personer, der kender lokationen",', '');
  time = 60_000;
  const invalid = await fetch(url);
  assert.equal(invalid.status, 503);
  assert.deepEqual(await invalid.json(), { error: 'directory_unavailable' });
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
