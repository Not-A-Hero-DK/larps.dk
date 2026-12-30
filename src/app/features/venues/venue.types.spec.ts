import { describe, expect, it } from 'vitest';
import { emptyFilters, filterVenues, Venue } from './venue.types';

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
  it('distinguishes a reported yes from conflicting access notes and treats an unspecified outdoor size as reported', () => {
    expect(filterVenues([base, unknown], { ...emptyFilters, access: 'wheelchair' })).toEqual([base]);
    expect(filterVenues([base], { ...emptyFilters, access: 'outdoor' })).toEqual([base]);
  });
});
