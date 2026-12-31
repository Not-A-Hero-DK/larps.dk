export interface VenuePoint {
  lat: number;
  lng: number;
  approximate: boolean;
}
export interface Venue {
  id: string;
  name: string;
  region: string;
  place: string;
  beds: string;
  extraBeds: string;
  type: string;
  outdoor: string;
  previousLarps: string;
  food: string;
  cleaning: string;
  accessibility: string;
  notes: string;
  listed: string;
  coordinates: VenuePoint | null;
  linkFields: Record<'website' | 'maps' | 'media' | 'links', string[]>;
  linkNotes: Record<'website' | 'maps' | 'media' | 'links', string>;
}
export interface VenueDirectory {
  venues: Venue[];
  regions: string[];
  categories: string[];
  legend: { label: string; description: string }[];
  demo: boolean;
  stale: boolean;
  fetchedAt: string | null;
}
export interface VenueFilters {
  query: string;
  region: string;
  beds: string;
  type: string;
}
export const emptyFilters: VenueFilters = { query: '', region: '', beds: '', type: '' };
const normalize = (value: string) => value.trim().toLocaleLowerCase('da-DK');
function matchesRegion(region: string, filter: string): boolean {
  const value = normalize(region);
  if (!filter) return true;
  if (filter === '@jutland') return value.includes('jylland');
  if (filter === '@zealand') return value.includes('sjælland') || value.includes('hovedstaden');
  return value === normalize(filter);
}
export function filterVenues(venues: readonly Venue[], filters: VenueFilters): Venue[] {
  return venues.filter(venue => {
    const query = normalize(filters.query);
    const searchable = [venue.name, venue.region, venue.place, venue.beds, venue.extraBeds, venue.type, venue.outdoor,
      venue.previousLarps, venue.food, venue.cleaning, venue.accessibility, venue.notes].map(normalize);
    // Values like "100?" are not verified numeric capacities; preserve them, but don't match numeric minimum filters.
    const beds = /^\d+$/.test(venue.beds.trim()) ? Number(venue.beds) : null;
    return (!query || searchable.some(value => value.includes(query)))
      && matchesRegion(venue.region, filters.region)
      && (!filters.type || normalize(venue.type) === normalize(filters.type))
      && (!filters.beds || (beds !== null && beds >= Number(filters.beds)));
  });
}

// The source remains untouched. Normalize only the displayed labels, including known
// terms for the selected UI language; preserve unrecognized source labels.
const legendLabelKeys: Readonly<Record<string, string>> = {
  'navn': 'name',
  'hjemmeside': 'website',
  'geografi': 'region',
  'placering': 'place',
  'google maps link': 'maps',
  'antal overnattende': 'beds',
  'ekstra overnattende': 'extraBeds',
  'opdeling': 'type',
  'udendørs areal (m2)': 'outdoor',
  'udendørs areal': 'outdoor',
  'scenarier tidligere kørt her': 'previousLarps',
  'mad/køkken': 'food',
  'rengøring': 'cleaning',
  'kørestolsvenlig?': 'accessibility',
  'andre noter': 'notes',
  'links til billeder/video': 'media',
  'andre links': 'links',
};

export function formatLegendLabel(label: string, translate: (key: string) => string): string {
  const clean = label.trim().replace(/\.+$/, '');
  const sourceKey = normalize(clean);
  if (Object.hasOwn(legendLabelKeys, sourceKey)) {
    const key = 'venues.legendLabels.' + legendLabelKeys[sourceKey];
    const value = translate(key);
    if (value !== key) return value;
  }
  return clean.charAt(0).toLocaleUpperCase('da-DK') + clean.slice(1);
}

// Mailto only opens the visitor's own email client; it never submits a correction.
export function correctionMailto(name: string, subjectPrefix: string, intro: string, prompt: string): string {
  const cleanName = name.replace(/\s+/g, ' ').trim();
  const subject = subjectPrefix + ': ' + cleanName;
  const body = intro + '\n' + cleanName + '\n\n' + prompt + '\n';
  return 'mailto:hosting@larps.dk?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}

export function readableVenueLink(field: keyof Venue['linkFields'], url: string, index: number, total: number, shortLink: string): string {
  if (field !== 'maps' && field !== 'media') return url;
  let label = shortLink;
  if (field === 'media') {
    try {
      const host = new URL(url).hostname.toLowerCase();
      const is = (domain: string) => host === domain || host.endsWith('.' + domain);
      if (is('youtube.com') || is('youtu.be') || is('youtube-nocookie.com')) label = 'YouTube';
      else if (is('vimeo.com')) label = 'Vimeo';
      else if (is('facebook.com') || is('fb.watch')) label = 'Facebook';
      else if (is('instagram.com')) label = 'Instagram';
      else if (is('drive.google.com')) label = 'Google Drive';
      else if (is('photos.google.com') || is('photos.app.goo.gl')) label = 'Google Photos';
      else if (is('airbnb.dk') || is('airbnb.com')) label = 'Airbnb';
      else if (is('flickr.com') || is('flic.kr')) label = 'Flickr';
      else if (is('dropbox.com')) label = 'Dropbox';
      else label = host.replace(/^www\./, '') || shortLink;
    } catch { /* The API already validates public URLs; keep a safe fallback label. */ }
  }
  return total > 1 ? label + ' ' + (index + 1) : label;
}
