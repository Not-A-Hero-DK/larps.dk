import { describe, expect, it } from 'vitest';
import { emptyFilters, filterVenues, formatLegendLabel, correctionMailto, readableVenueLink, Venue } from './venue.types';

const base: Venue = {
  id: 'one', name: 'Example hall', region: 'Fyn og øer', place: 'Test place', beds: '80', extraBeds: '?',
  type: 'Hall', outdoor: '?', previousLarps: '', food: 'Kitchen', cleaning: '', accessibility: 'Ja',
  notes: '', listed: '', coordinates: null, linkFields: { website: [], maps: [], media: [], links: [] }, linkNotes: { website: '', maps: '', media: '', links: '' },
};
const unknown = { ...base, id: 'two', name: 'Unknown hall', beds: '100?', accessibility: 'Nej. Ellers ja.', region: 'Bornholm' };
describe('venue filters', () => {
  it('uses the same combined region, text and verified numeric capacity filter for both views', () => {
    expect(filterVenues([base, unknown], { ...emptyFilters, region: 'fyn og øer', query: 'kitchen', beds: '50' })).toEqual([base]);
    expect(filterVenues([base, unknown], { ...emptyFilters, beds: '90' })).toEqual([]);
    const jland = { ...base, region: 'Sønderjylland' };
    expect(filterVenues([jland, unknown], { ...emptyFilters, region: '@jutland' })).toEqual([jland]);
  });
  it('preserves searchable outdoor and accessibility details without a dedicated filter', () => {
    expect(filterVenues([base, unknown], { ...emptyFilters, query: 'Ellers ja' })).toEqual([unknown]);
    expect(filterVenues([base], { ...emptyFilters })[0].outdoor).toBe('?');
  });
});

describe('legend presentation', () => {
  it('localizes known sheet labels without changing their source values', () => {
    const source = 'scenarier tidligere kørt her.';
    const key = 'venues.legendLabels.previousLarps';
    expect(formatLegendLabel(source, value => value === key ? 'Scenarier der tidligere er kørt her' : value))
      .toBe('Scenarier der tidligere er kørt her');
    expect(formatLegendLabel(source, value => value === key ? 'Larps previously held here' : value))
      .toBe('Larps previously held here');
    expect(source).toBe('scenarier tidligere kørt her.');
    expect(formatLegendLabel('  andre noter.  ', value => value)).toBe('Andre noter');
    expect(formatLegendLabel('nyt felt?', value => value)).toBe('Nyt felt?');
  });
});

describe('venue correction and readable links', () => {
  it('encodes a venue name and localized message into a mailto, without adding recipients or fields', () => {
    const value = correctionMailto('Ø & gård\nBcc: other@example.test', 'Rettelse', 'Hej', 'Hvad skal rettes?');
    const url = new URL(value);
    expect(url.pathname).toBe('hosting@larps.dk');
    expect(url.searchParams.get('subject')).toBe('Rettelse: Ø & gård Bcc: other@example.test');
    expect(url.searchParams.get('body')).toContain('Hvad skal rettes?');
    expect([...url.searchParams.keys()]).toEqual(['subject','body']);
  });
  it('uses platform labels only for actual domains and distinguishes multiple links', () => {
    expect(readableVenueLink('maps', 'https://maps.google.com/example', 0, 1, 'Link')).toBe('Link');
    expect(readableVenueLink('maps', 'https://maps.google.com/example', 1, 2, 'Link')).toBe('Link 2');
    expect(readableVenueLink('media', 'https://www.youtube.com/watch?v=abc', 0, 1, 'Link')).toBe('YouTube');
    expect(readableVenueLink('media', 'https://youtu.be/abc', 1, 2, 'Link')).toBe('YouTube 2');
    expect(readableVenueLink('media', 'https://youtube.com.example.org/video', 0, 1, 'Link')).toBe('youtube.com.example.org');
    expect(readableVenueLink('media', 'https://photos.google.com/abc', 0, 1, 'Link')).toBe('Google Photos');
    expect(readableVenueLink('website', 'https://example.org', 0, 1, 'Link')).toBe('https://example.org');
  });
});
