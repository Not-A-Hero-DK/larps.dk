/// <reference types="vite/client" />
import venueTemplate from './venues.component.html?raw';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LocaleService } from '@shared/services';
import { focusRetryIfLost, focusSelectionOrigin, VenuesComponent } from './venues.component';
import { VenueDirectory } from './venue.types';

const data: VenueDirectory = {
  demo: false, stale: false, fetchedAt: '2027-01-01T10:00:00Z', regions: ['Fyn og øer'], categories: ['Hall'],
  legend: [{ label: 'Sengepladser', description: 'Beds only' }],
  venues: [{
    id: '1', name: 'Fictional hall', region: 'Fyn og øer', place:'Fictional town', beds:'40', extraBeds:'?', type:'Hall',
    outdoor:'?', previousLarps:'', food:'Kitchen', cleaning:'', accessibility:'Delvist', notes:'', listed:'',
    coordinates:null, linkFields:{ website:[], maps:[], media:[], links:[] }, linkNotes:{ website:'Not listed online', maps:'', media:'', links:'' },
  }],
};
function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: LocaleService, useValue: { translate: (key:string) => key, isDanish: signal(true) } }],
  });
  const component = TestBed.runInInjectionContext(() => new VenuesComponent());
  return { component, http: TestBed.inject(HttpTestingController), locale: TestBed.inject(LocaleService) };
}
describe('venue directory', () => {
  it('marks reviewed Danish accessibility source text in both table and detail, not other values', () => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting(), {
      provide: LocaleService, useValue: {translate: (key:string) => key === 'venues.accessLabels.partial' ? 'Partially' : key, isDanish: signal(false)},
    }]});
    TestBed.overrideComponent(VenuesComponent, { set: {
      template: venueTemplate,
      templateUrl: undefined, styleUrl: undefined,
    }});
    const fixture = TestBed.createComponent(VenuesComponent);
    const component = fixture.componentInstance;
    component.mode.set('table');
    const http = TestBed.inject(HttpTestingController);
    const known = 'Nej. Mangler kørestolsvenligt toilet. Ellers ja.';
    http.expectOne('/api/venues').flush({...data, venues: [
      {...data.venues[0], accessibility: known},
      {...data.venues[0], id:'2', accessibility:'An original unverified language'},
      {...data.venues[0], id:'3', accessibility:'Delvist'},
    ]});
    component.selectVenue('1');
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const cells = [...root.querySelectorAll('tbody tr td:last-child span:not(.mobile-cell-label)')];
    expect(cells[0].textContent).toBe(known);
    expect(cells[0].getAttribute('lang')).toBe('da');
    expect(cells[1].getAttribute('lang')).toBeNull();
    expect(cells[2].textContent).toBe('Partially');
    expect(cells[2].getAttribute('lang')).toBeNull();
    const detail = [...root.querySelectorAll('.details dd')].find(el => el.textContent === known);
    expect(detail?.getAttribute('lang')).toBe('da');
    http.verify();
  });
  it('loads the same-origin directory, selects a row, filters it out, resets, and reads the legend', () => {
    const { component, http } = setup();
    expect(component.loading()).toBe(true);
    http.expectOne('/api/venues').flush(data);
    expect(component.loading()).toBe(false);
    component.selectVenue('1');
    expect(component.selected()?.food).toBe('Kitchen');
    // The compatibility field is not rendered as part of the detail view.
    expect(component.selected()?.listed).toBe('');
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
  it('shows only server-approved stale data and clears everything after a failed refresh, then recovers', () => {
    const { component, http, locale } = setup();
    http.expectOne('/api/venues').flush(data);
    component.selectVenue('1');
    component.mode.set('table');
    component.filter('beds', '25');
    component.load();
    http.expectOne('/api/venues').flush({ ...data, stale: true });
    expect(component.directory()?.stale).toBe(true);
    expect(component.selected()?.name).toBe('Fictional hall');
    expect(component.lastFetched()).toContain('2027');
    const danish = component.lastFetched();
    locale.isDanish.set(false);
    expect(component.lastFetched()).not.toBe(danish);

    component.load();
    http.expectOne('/api/venues').flush({ error: 'directory_unavailable' }, { status: 503, statusText: 'Unavailable' });
    expect(component.failed()).toBe(true);
    expect(component.directory()).toBeNull();
    expect(component.filtered()).toEqual([]);
    expect(component.selectedId()).toBeNull();
    expect(component.selected()).toBeNull();
    expect(component.correctionLink()).toBe('');
    expect(component.regions()).toEqual([]);
    expect(component.lastFetched()).toBe('');
    expect(component.mode()).toBe('table');
    expect(component.filters().beds).toBe('25');

    component.load();
    const newer = { ...data, fetchedAt: '2027-01-01T10:04:00Z', venues: [{ ...data.venues[0], name: 'Another venue' }] };
    http.expectOne('/api/venues').flush(newer);
    expect(component.failed()).toBe(false);
    expect(component.directory()?.stale).toBe(false);
    expect(component.filtered().map(venue => venue.name)).toEqual(['Another venue']);
    expect(component.selected()).toBeNull(); // a reused row id must not silently change the open details.
    http.verify();
  });
  it('clears selection when a stale snapshot has a new or unknown identity', () => {
    const { component, http } = setup();
    const second = { ...data.venues[0], id: '2', name: 'Another venue' };
    const snapshot = { ...data, venues: [data.venues[0], second] };
    http.expectOne('/api/venues').flush(snapshot);
    component.selectVenue('1');
    component.load();
    const reordered = { ...snapshot, stale: true, fetchedAt: '2027-01-01T10:01:00Z',
      venues: [{ ...second, id: '1' }, { ...data.venues[0], id: '2' }] };
    http.expectOne('/api/venues').flush(reordered);
    expect(component.selected()).toBeNull();
    component.selectVenue('1');
    component.load();
    http.expectOne('/api/venues').flush({ ...reordered, venues: snapshot.venues });
    expect(component.selected()).toBeNull(); // Even a reused timestamp may not change the selected row identity.
    component.selectVenue('1');
    component.load();
    http.expectOne('/api/venues').flush({ ...snapshot, stale: true, fetchedAt: null });
    expect(component.selected()).toBeNull();
    component.selectVenue('1');
    component.load();
    http.expectOne('/api/venues').flush({ ...snapshot, stale: true, fetchedAt: null });
    expect(component.selected()).toBeNull(); // Missing timestamps cannot establish the same snapshot.
    http.verify();
  });
  it('clears selection on a fresh snapshot with a reused row ID or removed venue', () => {
    const { component, http } = setup();
    http.expectOne('/api/venues').flush(data);
    component.selectVenue('1');
    component.load();
    http.expectOne('/api/venues').flush({ ...data, venues: [{ ...data.venues[0], name: 'Other venue' }] });
    expect(component.selectedId()).toBeNull();
    component.selectVenue('1');
    component.load();
    http.expectOne('/api/venues').flush({ ...data, venues: [] });
    expect(component.selectedId()).toBeNull();
    expect(component.filtered()).toEqual([]);
    http.verify();
  });
  it('returns keyboard focus to the actual selection origin, or the current view when removed', () => {
    const origin = document.createElement('button');
    const fallback = document.createElement('button');
    document.body.append(origin, fallback);
    try {
      fallback.focus();
      focusSelectionOrigin(origin, fallback);
      expect(document.activeElement).toBe(origin);
      origin.remove();
      focusSelectionOrigin(origin, fallback);
      expect(document.activeElement).toBe(fallback);
    } finally { origin.remove(); fallback.remove(); }
  });
  it('restores a replacement retry control only when focus was lost', () => {
    const retry = document.createElement('button');
    const other = document.createElement('button');
    document.body.append(retry, other);
    try {
      other.focus();
      focusRetryIfLost(retry);
      expect(document.activeElement).toBe(other);
      other.remove();
      focusRetryIfLost(retry);
      expect(document.activeElement).toBe(retry);
    } finally { retry.remove(); other.remove(); }
  });
  it('does not select a venue outside the filtered directory', () => {
    const { component, http } = setup();
    http.expectOne('/api/venues').flush(data);
    component.filter('query', 'unmatchable');
    component.selectVenue('1');
    expect(component.selectedId()).toBeNull();
    expect(component.selected()).toBeNull();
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
