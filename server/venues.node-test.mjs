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

function mappedPoint(...mapLinks) {
  const csv = header + '\nExample,https://example.test,Midtjylland,Demo,"' + mapLinks.join(' ') + '"';
  return readDirectory(csv, legend).venues[0].coordinates;
}

test('extracts direct place-scoped coordinates without using coordinates of earlier searches', () => {
  const tr = 'https://www.google.dk/maps/place/Tr%C3%B8jborg+Hovedg%C3%A5rd/@55.0205223,8.7551398,188m/data=!3m1!1e3!4m14!1m7!3m6!1s0x1:0x2!2sTr%C3%B8jborg+Slotsruin!8m2!3d55.0214385!4d8.7540221!16s/g/121kvsld!3m5!1s0x3:0x4!8m2!3d55.020294!4d8.755771!16s/g/11l6qpnm6c';
  const ulvsborg = 'https://www.google.dk/maps/place/Ulvsborg+Historisk+V%C3%A6rksted/@55.7897754,11.5281962,446m/data=!3m1!1e3!4m13!1m7!3m6!1s0x1:0x2!2sToftholmvej+66!3b1!8m2!3d55.7904848!4d11.5224074!3m4!1s0x3:0x4!8m2!3d55.7897114!4d11.5287248';
  assert.deepEqual(mappedPoint(tr), { lat: 55.020294, lng: 8.755771, approximate: false });
  assert.deepEqual(mappedPoint(ulvsborg), { lat: 55.7897114, lng: 11.5287248, approximate: false });

  // Appending an unrelated group after the direct place record doesn't change the destination.
  const appendedSearch = 'https://www.google.dk/maps/place/X/data=!4m10!3m4!1s0x1:0x2!8m2!3d55.5!4d12.5!1m4!8m2!3d56.5!4d13.5!2sSearch';
  assert.deepEqual(mappedPoint(appendedSearch), { lat: 55.5, lng: 12.5, approximate: false });
});

test('maps explicit numeric search and direction destinations, not place IDs, origin or viewport', () => {
  const exact = { lat: 54.925053, lng: 10.75032, approximate: false };
  assert.deepEqual(mappedPoint('https://www.google.dk/maps?api=1&q=54.925053%2C10.75032'), exact);
  assert.deepEqual(mappedPoint('https://www.google.com/maps/search/?api=1&query=54.925053%2C10.75032'), exact);
  assert.deepEqual(mappedPoint('https://www.google.com/maps/dir/?api=1&origin=56,11&destination=54.925053,10.75032'), exact);
  assert.equal(mappedPoint('https://www.google.com/maps/dir/?api=1&origin=56,11&destination=Town'), null);
  assert.equal(mappedPoint('https://www.google.com/maps/dir/?api=1&destination=54.925053,10.75032&destination_place_id=other'), null);
  assert.equal(mappedPoint('https://www.google.com/maps/search/?api=1&query=54.925053,10.75032&query_place_id=other'), null);
  assert.equal(mappedPoint('https://www.google.com/maps?query=55,12&q=Town'), null);
  assert.equal(mappedPoint('https://www.google.com/maps?q=Town&ll=56.765614,9.104444'), null);
  assert.deepEqual(mappedPoint('https://www.google.com/maps/@56.1,10.2,12z'), { lat: 56.1, lng: 10.2, approximate: true });
  assert.equal(mappedPoint('https://www.google.dk/maps/search/spejder/@56.4567874,10.5783518,3441m/data=!3m1!1e3'), null);
});

test('prefers exact points over viewports and leaves genuinely conflicting points unmapped', () => {
  const viewport = 'https://www.google.com/maps/place/X/@56.1,10.2,12z';
  const place = 'https://www.google.com/maps/place/X/@56.1,10.2,12z/data=!4m5!3m4!1s0x1:0x2!8m2!3d56.2!4d10.3';
  const exact = { lat: 56.2, lng: 10.3, approximate: false };
  assert.deepEqual(mappedPoint(viewport, place), exact);
  assert.deepEqual(mappedPoint(place, viewport), exact);
  assert.deepEqual(mappedPoint(place, 'https://www.google.com/maps?q=56.2,10.3'), exact);
  assert.equal(mappedPoint(place, 'https://www.google.com/maps?q=57.2,10.3'), null);
  assert.equal(mappedPoint('https://www.google.com/maps/place/X/data=!4m10!3m4!1s0x1:0x2!8m2!3d56.2!4d10.3!3m4!1s0x3:0x4!8m2!3d57.2!4d10.3'), null);
  assert.equal(mappedPoint('https://www.google.com/maps/place/X/@56.1,10.2,12z/data=!4m9!3m4!1s0x1:0x2!8m2!3d56.2!4d10.3'), null);
});

test('rejects malformed, non-finite, out-of-range and non-map coordinates', () => {
  for (const url of [
    'https://www.google.com/maps?q=91,10',
    'https://www.google.com/maps?q=55,181',
    'https://www.google.com/maps?q=NaN,10',
    'https://www.google.com/maps?q=55,10,12',
    'https://www.google.com/maps?q=55,10&q=56,11',
    'https://www.google.com/maps/place/X/@55,10,10z/data=!4m5!3m4!1s0x1:0x2!8m2!3d91!4d12',
    'https://www.google.com/search?q=55,10',
    'https://example.com/maps?q=55,10',
    'https://maps.app.goo.gl/example',
  ]) assert.equal(mappedPoint(url), null, url);
});
