import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LocaleService } from '@shared/services';
import { VenuesComponent } from './venues.component';
import { VenueDirectory } from './venue.types';

const data: VenueDirectory = {
  demo: true, stale: false, fetchedAt: null, regions: ['Fyn og øer'], categories: ['Hall'],
  legend: [{ label: 'Sengepladser', description: 'Beds only' }],
  venues: [{
    id: '1', name: 'Fictional hall', region: 'Fyn og øer', place:'Fictional town', beds:'40', extraBeds:'?', type:'Hall',
    outdoor:'?', previousLarps:'', food:'Kitchen', cleaning:'', accessibility:'Delvist', notes:'', listed:'Source marker',
    coordinates:null, linkFields:{ website:[], maps:[], media:[], links:[] }, linkNotes:{ website:'Not listed online', maps:'', media:'', links:'' },
  }],
};
function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: LocaleService, useValue: { translate: (key:string) => key } }],
  });
  const component = TestBed.runInInjectionContext(() => new VenuesComponent());
  return { component, http: TestBed.inject(HttpTestingController) };
}
describe('venue directory', () => {
  it('loads the same-origin directory, selects a row, filters it out, resets, and reads the legend', () => {
    const { component, http } = setup();
    expect(component.loading()).toBe(true);
    http.expectOne('/api/venues').flush(data);
    expect(component.loading()).toBe(false);
    component.selectVenue('1');
    expect(component.selected()?.food).toBe('Kitchen');
    // Keep source metadata in the directory, but omit it from the public details.
    expect(component.selected()?.listed).toBe('Source marker');
    expect(component.detailFields).not.toContain('listed');
    expect(component.linkFields).toEqual(['website', 'maps', 'media', 'links']);
    component.filter('query','unmatchable');
    expect(component.filtered()).toEqual([]);
    expect(component.selected()).toBeNull();
    component.clear();
    expect(component.filtered().map(venue => venue.name)).toEqual(['Fictional hall']);
    component.mode.set('legend');
    expect(component.directory()?.legend).toEqual([{ label: 'Sengepladser', description: 'Beds only' }]);
    http.verify();
  });
  it('reports an outage and retries without inserting demo data', () => {
    const { component, http } = setup();
    http.expectOne('/api/venues').flush({}, { status:503, statusText:'Unavailable' });
    expect(component.failed()).toBe(true);
    expect(component.directory()).toBeNull();
    component.load();
    expect(component.loading()).toBe(true);
    http.expectOne('/api/venues').flush(data);
    expect(component.failed()).toBe(false);
    expect(component.directory()?.venues).toEqual(data.venues);
    http.verify();
  });
});
