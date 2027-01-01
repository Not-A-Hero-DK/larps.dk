import { afterNextRender, ChangeDetectionStrategy, Component, effect, ElementRef, input, OnDestroy, output, signal, untracked, viewChild } from '@angular/core';
import * as L from 'leaflet';
import type { GeoJsonObject } from 'geojson';
import { TranslatePipe } from '@shared/pipes';
import { Venue } from './venue.types';

@Component({
  selector: 'larp-venue-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="map-frame">
      <div #mapElement class="venue-map" [attr.aria-label]="'venues.mapLabel' | tr" role="region"></div>
      <div class="map-controls">
        <button type="button" class="btn btn-outline" (click)="zoom(1)" [attr.aria-label]="'venues.zoomIn' | tr">+</button>
        <button type="button" class="btn btn-outline" (click)="zoom(-1)" [attr.aria-label]="'venues.zoomOut' | tr">−</button>
        <button type="button" class="btn btn-outline" (click)="reset()">{{ 'venues.resetMap' | tr }}</button>
      </div>
    </div>
    @if (tilesUnavailable()) {
      <p class="map-note" role="status">{{ 'venues.mapUnavailable' | tr }}</p>
    }
  `,
})
export class VenueMap implements OnDestroy {
  readonly venues = input.required<readonly Venue[]>();
  readonly selected = input<string | null>(null);
  readonly selectedVenue = output<string>();
  readonly mapElement = viewChild.required<ElementRef<HTMLElement>>('mapElement');
  readonly tilesUnavailable = signal(false);
  private readonly initialized = signal(false);
  private map?: L.Map;
  private markers?: L.LayerGroup;
  private readonly pins = new Map<string, L.Marker>();

  constructor() {
    afterNextRender(() => {
      this.map = L.map(this.mapElement().nativeElement, { zoomControl: false, scrollWheelZoom: false, attributionControl: true })
        .setView([55.9, 10.4], 7);
      const map = this.map;
      const leafletCredit = map.attributionControl.options.prefix;
      if (typeof leafletCredit === 'string') {
        map.attributionControl.setPrefix(leafletCredit.replace('<a ', '<a target="_blank" rel="noopener noreferrer" '));
      }
      const palette = getComputedStyle(this.mapElement().nativeElement);
      const outlineColor = palette.getPropertyValue('--brand-lichen').trim();
      const landColor = palette.getPropertyValue('--brand-birch').trim();
      map.createPane('geographic-outline').style.zIndex = '190';
      void fetch('/assets/maps/europe.geojson').then(response => {
        if (!response.ok) throw new Error('Outline unavailable');
        return response.json() as Promise<GeoJsonObject>;
      }).then(geography => {
        if (this.map !== map) return;
        L.geoJSON(geography, {
          pane: 'geographic-outline', interactive: false,
          attribution: '<a target="_blank" rel="noopener noreferrer" href="https://www.naturalearthdata.com/">Natural Earth</a> (public domain)',
          style: { color: outlineColor, weight: 1, fillColor: landColor, fillOpacity: 1 },
        }).addTo(map);
      }).catch(() => undefined);
      this.markers = L.layerGroup().addTo(this.map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).on('tileerror', () => this.tilesUnavailable.set(true))
        .on('tileload', () => this.tilesUnavailable.set(false)).addTo(this.map);
      this.initialized.set(true);
    });
    effect(() => {
      const venues = this.venues();
      if (!this.initialized()) return;
      this.refreshPins(venues, untracked(this.selected));
    });
    effect(() => {
      const selected = this.selected();
      if (!this.initialized()) return;
      for (const [id, pin] of this.pins) {
        pin.getElement()?.classList.toggle('selected', id === selected);
        pin.getElement()?.setAttribute('aria-pressed', String(id === selected));
      }
      const pin = selected ? this.pins.get(selected) : undefined;
      if (pin && !this.map?.getBounds().contains(pin.getLatLng())) this.map?.panTo(pin.getLatLng(), { animate: false });
    });
  }
  private refreshPins(venues: readonly Venue[], selected: string | null) {
    this.markers?.clearLayers();
    this.pins.clear();
    for (const venue of venues) {
      if (!venue.coordinates) continue;
      const { lat, lng } = venue.coordinates;
      const pin = L.marker([lat, lng], {
        title: venue.name, alt: venue.name, keyboard: true, riseOnHover: true,
        icon: L.divIcon({ className: 'venue-pin', html: '<span aria-hidden="true"></span>', iconSize: [36, 36], iconAnchor: [18, 18] }),
      }).on('click', () => this.selectedVenue.emit(venue.id));
      this.markers?.addLayer(pin);
      this.pins.set(venue.id, pin);
      pin.getElement()?.classList.toggle('selected', venue.id === selected);
      pin.getElement()?.setAttribute('aria-label', venue.name);
      pin.getElement()?.setAttribute('data-venue-id', venue.id);
      pin.getElement()?.setAttribute('data-venue-source', 'pin');
      pin.getElement()?.setAttribute('aria-pressed', String(venue.id === selected));
      // Leaflet's DivIcon marker is a focusable role=button, not a native button.
      // Make both expected keyboard activation keys work without also panning the map.
      pin.getElement()?.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        this.selectedVenue.emit(venue.id);
      });
    }
    this.reset();
  }
  public reset() {
    const bounds = L.latLngBounds([...this.pins.values()].map(pin => pin.getLatLng()));
    if (bounds.isValid()) this.map?.fitBounds(bounds, { maxZoom: 10, padding: [24, 24], animate: false });
    else this.map?.setView([55.9, 10.4], 7, { animate: false });
  }
  public zoom(amount: number) {
    this.map?.setZoom(this.map.getZoom() + amount, { animate: false });
  }
  ngOnDestroy() {
    this.map?.remove();
    this.map = undefined;
  }
}
