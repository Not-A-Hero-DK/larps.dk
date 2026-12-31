import { describe, expect, it } from 'vitest';
import { emptyFilters, filterVenues, formatLegendLabel, Venue } from './venue.types';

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
