const maxBytes = 2 * 1024 * 1024;
const freshFor = 60_000;
const maxSnapshotAge = 5 * 60_000;

class TemporarySourceError extends Error {}
const fields = ['name', 'website', 'region', 'place', 'maps', 'beds', 'extraBeds', 'type', 'outdoor', 'previousLarps', null, 'food', 'cleaning', 'accessibility', 'notes', 'media', 'links'];
const headers = ['navn', 'hjemmeside', 'geografi', 'placering', 'google maps link', 'antal overnattende', 'ekstra overnattende', 'opdeling', 'udendørs areal (m2)', 'scenarier tidligere kørt her.', 'personer, der kender lokationen.', 'mad/køkken', 'rengøring', 'kørestolsvenlig?', 'andre noter.', 'links til billeder/video', 'andre links'];
const tidy = (value) => String(value ?? '').trim();
const normal = (value) => tidy(value).toLocaleLowerCase('da-DK');
// Only these known labels lost a trailing period. Keep the private column's
// expected position mandatory so a shifted schema can never publish its data.
const headerAliases = new Map([
  [9, 'scenarier tidligere kørt her'],
  [10, 'personer, der kender lokationen'],
  [14, 'andre noter'],
]);

function validVenueHeader(header) {
  if (!headers.every((name, i) => normal(header[i]) === name || normal(header[i]) === headerAliases.get(i))) return false;
  const legacy = normal(header[headers.length]);
  return (!legacy || legacy === 'tilføjet til hjemmeside') &&
    header.slice(headers.length + 1).every(value => !tidy(value));
}

// Google Sheets CSV uses quotes, doubled quotes and can contain literal line breaks in cells.
export function parseCsv(value) {
  const csv = value.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], cell = '', quoted = false;
  const finish = () => { row.push(cell); cell = ''; };
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && !cell) quoted = true;
    else if (char === ',') finish();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && csv[i + 1] === '\n') i++;
      finish(); rows.push(row); row = [];
    } else cell += char;
  }
  if (quoted) throw new Error('Invalid CSV');
  if (cell || row.length) { finish(); rows.push(row); }
  return rows;
}

// The sheet is unlisted and currently link-editable: never expose its ID/URL or
// the personal acquaintance column. Render all remaining notes as text, not HTML.
function publicText(value, sourceId) {
  const text = tidy(value);
  if ((sourceId && text.includes(sourceId)) || /docs\.google\.com\/spreadsheets\/d\//i.test(text)) return '';
  return text.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[contact withheld]');
}

function links(value, sourceId) {
  return publicText(value, sourceId).match(/https?:\/\/[^\s<>"'\]]+|www\.[^\s<>"'\]]+/gi)?.map(x => x.replace(/[.,;)]+$/, '')).filter(x => {
    try {
      const url = new URL(x.startsWith('www.') ? 'https://' + x : x);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  }).map(x => x.startsWith('www.') ? 'https://' + x : x) ?? [];
}

const coordinate = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/;
function pair(lat, lng, approximate = false) {
  if (!coordinate.test(lat + ',' + lng)) return null;
  const point = { lat: Number(lat), lng: Number(lng), approximate };
  return Number.isFinite(point.lat) && Number.isFinite(point.lng)
    && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180 ? point : null;
}

function numericPoint(value, approximate = false) {
  const match = value?.trim().match(coordinate);
  return match ? pair(match[1], match[2], approximate) : null;
}

// A Google Maps data group (e.g. !4m14) counts the following raw tokens,
// including nested groups. Inspect only direct children, not arbitrary
// coordinate pairs elsewhere in the data (often a prior search or address).
function siblings(tokens) {
  const result = [];
  for (let i = 0; i < tokens.length;) {
    const match = tokens[i].match(/^(\d+)m(\d+)$/);
    const length = match ? Number(match[2]) : 0;
    if (!Number.isSafeInteger(length) || i + length >= tokens.length) return null;
    result.push({ token: tokens[i], children: match ? tokens.slice(i + 1, i + length + 1) : null });
    i += length + 1;
  }
  return result;
}

function placePoints(data) {
  const roots = siblings(data.split('!').slice(1)) ?? [];
  const points = [];
  for (const root of roots) {
    if (!/^4m\d+$/.test(root.token)) continue;
    for (const record of siblings(root.children) ?? []) {
      if (!/^3m\d+$/.test(record.token)) continue;
      const fields = siblings(record.children) ?? [];
      if (!fields.some(field => /^1s.+/.test(field.token))) continue;
      for (const field of fields) {
        if (field.token !== '8m2') continue;
        const [lat, lng] = field.children;
        if (lat.startsWith('3d') && lng.startsWith('4d')) {
          const point = pair(lat.slice(2), lng.slice(2));
          if (point) points.push(point);
        }
      }
    }
  }
  return points;
}

function parameterPoints(params, names) {
  const values = names.flatMap(name => params.getAll(name));
  const points = values.map(value => numericPoint(value));
  // Duplicate destination/query parameters are only safe when all values
  // are numeric; differing numeric values are rejected by selectPoint.
  return points.every(Boolean) ? points : [];
}

function mapPoints(map) {
  try {
    const url = new URL(map);
    if (!/^(?:www\.)?google\.(?:com|dk)$/.test(url.hostname) && url.hostname !== 'maps.google.com') return [];
    const path = decodeURIComponent(url.pathname);
    if (!/^\/maps(?:\/|$)/.test(path)) return [];
    const params = url.searchParams;
    if (/^\/maps\/dir(?:\/|$)/.test(path)) {
      // Only a numeric explicit destination identifies the destination, never
      // the origin, route viewport, or a separately supplied destination ID.
      return params.has('destination_place_id') ? [] :
        parameterPoints(params, ['destination']);
    }
    const place = path.match(/^\/maps\/place\/([^/]+)/);
    const search = /^\/maps(?:\/search)?\/?$/.test(path);
    if (!place && !search && !/^\/maps\/@/.test(path)) return [];
    const exact = [];
    if (place) {
      const explicit = numericPoint(place[1]);
      if (explicit) exact.push(explicit);
      const data = path.match(/\/data=(!.*)$/);
      if (data) {
        const points = placePoints(data[1]);
        exact.push(...points);
        // Unknown/invalid place data with coordinates must not be relabelled
        // as a viewport pin simply because an @ coordinate is also present.
        if (!points.length && /!3d|!4d/.test(data[1])) return [];
      }
    }
    if (search && !params.has('query_place_id') && !params.has('place_id') && !params.has('cid')) {
      exact.push(...parameterPoints(params, ['q', 'query']));
    }
    if (exact.length) return exact;
    // A map viewport is only approximate (and is not a route destination).
    const viewport = path.match(/\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,|\/|$)/);
    const approximate = viewport ? pair(viewport[1], viewport[2], true) : null;
    return approximate ? [approximate] : [];
  } catch { return []; }
}

function selectPoint(mapLinks) {
  const points = mapLinks.flatMap(mapPoints);
  const exact = points.filter(point => !point.approximate);
  const candidates = exact.length ? exact : points;
  const first = candidates[0];
  return first && candidates.every(point => point.lat === first.lat && point.lng === first.lng) ? first : null;
}

export function readDirectory(venueCsv, legendCsv, sourceId = '') {
  const [header = [], ...rows] = parseCsv(venueCsv);
  if (!validVenueHeader(header)) throw new Error('Unexpected venue schema');
  const legendRows = parseCsv(legendCsv);
  if (normal(legendRows[0]?.[1]) !== 'beskrivelse' || normal(legendRows[0]?.[3]) !== 'geografi' || normal(legendRows[0]?.[4]) !== 'opdeling') throw new Error('Unexpected legend schema');
  const regions = legendRows.slice(1).map(row => publicText(row[3], sourceId)).filter(Boolean);
  const categories = legendRows.slice(1).map(row => publicText(row[4], sourceId)).filter(Boolean);
  const legend = legendRows.slice(1).flatMap(row => {
    const label = publicText(row[0], sourceId), description = publicText(row[1], sourceId);
    return label && description && !normal(label).startsWith('personer') ? [{ label, description }] : [];
  });
  const venues = rows.flatMap((row, i) => {
    if (!tidy(row[0])) return [];
    const venue = Object.fromEntries(fields.flatMap((name, col) => name ? [[name, publicText(row[col], sourceId)]] : []));
    venue.region = regions.find(region => normal(region) === normal(venue.region)) ?? venue.region;
    const mapLinks = links(venue.maps, sourceId);
    const coordinates = selectPoint(mapLinks);
    const linkFields = Object.fromEntries(['website', 'maps', 'media', 'links'].map(key => [key, links(venue[key], sourceId)]));
    const linkNotes = Object.fromEntries(Object.keys(linkFields).map(key => [key, linkFields[key].length ? '' : venue[key]]));
    for (const key of Object.keys(linkFields)) delete venue[key];
    // Retain the DTO key for compatibility without exposing obsolete source metadata.
    return [{ ...venue, listed: '', id: String(i + 1), coordinates, linkFields, linkNotes }];
  });
  return { venues, regions, categories, legend };
}

async function downloadCsv(id, gid, request = fetch) {
  let url = new URL(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`);
  const signal = AbortSignal.timeout(30000);
  for (let redirects = 0; redirects < 4; redirects++) {
    if (url.protocol !== 'https:' || !(url.hostname === 'docs.google.com' || url.hostname.endsWith('.googleusercontent.com'))) throw new Error('Unexpected source host');
    let response;
    try {
      response = await request(url, { method: 'GET', redirect: 'manual', signal });
    } catch {
      throw new TemporarySourceError('Directory source temporarily unavailable');
    }
    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get('location');
      await response.body?.cancel();
      if (!next) throw new Error('Missing redirect');
      url = new URL(next, url); continue;
    }
    if (!response.ok || !response.headers.get('content-type')?.includes('text/csv') || !response.body) {
      await response.body?.cancel();
      if (response.status === 429 || response.status >= 500) {
        throw new TemporarySourceError('Directory source temporarily unavailable');
      }
      throw new Error('Directory source unavailable');
    }
    let bytes = 0;
    const decoder = new TextDecoder(), reader = response.body.getReader();
    let data = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) throw new Error('Directory source too large');
        data += decoder.decode(value, { stream: true });
      }
      return data + decoder.decode();
    } finally { await reader.cancel(); }
  }
  throw new Error('Too many redirects');
}

export function createVenueLoader({ id, demo, request = fetch, now = Date.now }) {
  let last, inFlight;
  return async () => {
    if (demo) {
      const { demoDirectory } = await import('./venues-demo.mjs');
      return { ...demoDirectory, demo: true, stale: false, fetchedAt: null };
    }
    if (!id || !/^[\w-]{20,100}$/.test(id)) throw new Error('Directory source not configured');
    if (last && now() - last.time < freshFor) return last.data;
    if (!inFlight) {
      inFlight = (async () => {
        try {
          const results = await Promise.allSettled([downloadCsv(id, 0, request), downloadCsv(id, 1649204477, request)]);
          const failures = results.filter(result => result.status === 'rejected');
          if (failures.length) {
            // Access/schema errors in either tab must never be masked by a temporary outage in the other.
            throw failures.find(result => !(result.reason instanceof TemporarySourceError))?.reason ?? failures[0].reason;
          }
          const [venues, legend] = results.map(result => result.value);
          const data = { ...readDirectory(venues, legend, id), demo: false, stale: false, fetchedAt: new Date(now()).toISOString() };
          last = { time: now(), data };
          return data;
        } catch (error) {
          if (error instanceof TemporarySourceError && last && now() - last.time < maxSnapshotAge) {
            return { ...last.data, stale: true };
          }
          last = undefined;
          throw new Error('Directory source unavailable');
        } finally { inFlight = undefined; }
      })();
    }
    return inFlight;
  };
}
