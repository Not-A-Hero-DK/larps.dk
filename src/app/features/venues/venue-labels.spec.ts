import { describe, expect, it } from 'vitest';
import en from '../../../../public/assets/locales/en.json';
import da from '../../../../public/assets/locales/da.json';
import { venueDisplayLabel, venueSourceLanguage } from './venue-labels';
import { emptyFilters, filterVenues, Venue } from './venue.types';

const translate = (locale: typeof en) => (key: string) => {
  const value = key.split('.').reduce<unknown>((current, part) =>
    current && typeof current === 'object' && Object.hasOwn(current, part)
      ? (current as Record<string, unknown>)[part] : undefined, locale);
  return typeof value === 'string' ? value : key;
};

describe('venue label presentation', () => {
  it('localizes known categories and regions, preserving the stable source filter', () => {
    const region = 'Andre Lande';
    const type = 'Lokaler med plads til 50-100 deltagere';
    expect(venueDisplayLabel('region', region, translate(da))).toBe('Andre lande');
    expect(venueDisplayLabel('region', region, translate(en))).toBe('Other countries');
    expect(venueDisplayLabel('type', type, translate(en))).toBe('Indoor space for 50–100 participants');
    const venue = { id: 'example', name: 'Fictional hall', region, type, beds: '80', place: '', extraBeds: '', outdoor: '', previousLarps: '', food: '', cleaning: '', accessibility: '', notes: '', listed: '', coordinates: null, linkFields: {website: [], maps: [], media: [], links: []}, linkNotes: {website: '', maps: '', media: '', links: ''} } satisfies Venue;
    expect(filterVenues([venue], {...emptyFilters, region, type, beds: '50', query: 'fictional'})).toEqual([venue]);
    expect(venue.region).toBe(region);
    expect(venue.type).toBe(type);
  });
  it('tags exact reviewed Danish prose, but never guesses changed or unknown text', () => {
    expect(venueSourceLanguage('Nej. Mangler kørestolsvenligt toilet. Ellers ja.')).toBe('da');
    expect(venueSourceLanguage('Til dels. Der er ikke egnet toilet og døre er lidt smalle.')).toBe('da');
    expect(venueSourceLanguage('Nej. Mangler kørestolsvenligt toilet. Changed')).toBeNull();
    expect(venueSourceLanguage('Accessible entrance')).toBeNull();
    expect(venueSourceLanguage('Delvist')).toBeNull();
    expect(venueSourceLanguage('')).toBeNull();
  });
  it('does not translate names or unknown source values or change facts', () => {
    expect(venueDisplayLabel('accessibility', 'Delvist', translate(en))).toBe('Partially');
    expect(venueDisplayLabel('accessibility', 'Nej. Mangler kørestolsvenligt toilet.', translate(en))).toBe('Nej. Mangler kørestolsvenligt toilet.');
    expect(venueDisplayLabel('type', 'Rum m op til 6 køjer i to fløje.', translate(en))).toBe('Rum m op til 6 køjer i to fløje.');
    expect(venueDisplayLabel('region', 'Unknown region', translate(en))).toBe('Unknown region');
    expect(venueDisplayLabel('type', '', translate(en))).toBe('Not specified');
    expect(venueDisplayLabel('region', 'constructor', translate(en))).toBe('constructor');
  });
});
