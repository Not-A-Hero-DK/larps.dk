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
