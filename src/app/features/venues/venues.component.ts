import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@shared/pipes';
import { VenueMap } from './venue-map';
import { emptyFilters, filterVenues, VenueDirectory, VenueFilters } from './venue.types';

@Component({
  selector: 'larp-venues',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, VenueMap],
  templateUrl: './venues.component.html',
  styleUrl: './venues.component.scss',
})
export class VenuesComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  readonly directory = signal<VenueDirectory | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly views = ['map','table','legend'] as const;
  readonly mode = signal<(typeof this.views)[number]>('map');
  readonly filters = signal<VenueFilters>({ ...emptyFilters });
  readonly selectedId = signal<string | null>(null);
  readonly filtered = computed(() => filterVenues(this.directory()?.venues ?? [], this.filters()));
  readonly selected = computed(() => this.filtered().find(venue => venue.id === this.selectedId()) ?? null);
  readonly regions = computed(() => [...new Set([...(this.directory()?.regions ?? []), ...(this.directory()?.venues ?? []).map(venue => venue.region)])].filter(Boolean));
  readonly categories = computed(() => [...new Set([...(this.directory()?.categories ?? []), ...(this.directory()?.venues ?? []).map(venue => venue.type)])].filter(Boolean));
  readonly unmappedCount = computed(() => this.filtered().filter(venue => !venue.coordinates).length);
  readonly detailFields = ['beds', 'extraBeds', 'type', 'outdoor', 'food', 'cleaning', 'accessibility', 'previousLarps', 'notes', 'listed'] as const;
  readonly linkFields = ['website', 'maps', 'media', 'links'] as const;
  constructor() { this.load(); }
  public load() {
    if (this.loading()) return;
    this.loading.set(true); this.failed.set(false);
    this.http.get<VenueDirectory>('/api/venues').pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => { this.directory.set(data); this.loading.set(false); },
      error: () => { this.loading.set(false); this.failed.set(true); },
    });
  }
  public filter<K extends keyof VenueFilters>(key: K, value: VenueFilters[K]) {
    this.filters.update(filters => ({ ...filters, [key]: value }));
    if (!this.selected()) this.selectedId.set(null);
  }
  public clear() { this.filters.set({ ...emptyFilters }); }
  public selectVenue(id: string) { this.selectedId.set(id); }
}
