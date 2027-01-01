import { HttpClient } from '@angular/common/http';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@shared/pipes';
import { LocaleService } from '@shared/services';
import { VenueMap } from './venue-map';
import { venueDisplayLabel, venueSourceLanguage } from './venue-labels';
import { emptyFilters, filterVenues, VenueDirectory, VenueFilters, formatLegendLabel, correctionMailto, readableVenueLink } from './venue.types';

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
  private readonly locale = inject(LocaleService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef, { optional: true });
  private readonly detailsHeading = viewChild<ElementRef<HTMLElement>>('detailsHeading');
  private readonly viewSwitch = viewChild<ElementRef<HTMLElement>>('viewSwitch');
  private readonly errorRetry = viewChild<ElementRef<HTMLElement>>('errorRetry');
  private returnOrigin: { id: string; source: 'table' | 'list' | 'pin'; mode: 'map' | 'table' | 'legend' } | null = null;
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
  readonly lastFetched = computed(() => {
    const fetchedAt = this.directory()?.fetchedAt;
    if (!fetchedAt || !Number.isFinite(Date.parse(fetchedAt))) return '';
    return new Intl.DateTimeFormat(this.locale.isDanish() ? 'da-DK' : 'en-GB', {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    }).format(new Date(fetchedAt));
  });
  readonly unmappedCount = computed(() => this.filtered().filter(venue => !venue.coordinates).length);
  readonly correctionLink = computed(() => {
    const venue = this.selected();
    if (!venue) return '';
    return correctionMailto(venue.name, this.locale.translate('venues.correctionSubject'),
      this.locale.translate('venues.correctionIntro'), this.locale.translate('venues.correctionPrompt'));
  });
  readonly tableDetailFields = ['region', 'beds', 'type', 'accessibility'] as const;
  readonly tableFields = ['name', ...this.tableDetailFields] as const;
  readonly detailFields = ['beds', 'extraBeds', 'type', 'outdoor', 'food', 'cleaning', 'accessibility', 'previousLarps', 'notes'] as const;
  readonly linkFields = ['website', 'maps', 'media', 'links'] as const;
  constructor() { this.load(); }
  public load(retryControl?: EventTarget | null) {
    if (this.loading()) return;
    const restoreRetry = retryControl != null && this.host?.nativeElement.ownerDocument.activeElement === retryControl;
    this.loading.set(true); this.failed.set(false);
    this.http.get<VenueDirectory>('/api/venues').pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => {
        // IDs follow source row order. Retain a selected venue only when the server
        // serves the same identified stale snapshot, never a later stale/fresh one.
        const previous = this.directory();
        const selected = this.selected();
        const next = data.venues.find(venue => venue.id === this.selectedId());
        const sameSnapshot = data.stale && previous?.fetchedAt && Number.isFinite(Date.parse(previous.fetchedAt))
          && previous.fetchedAt === data.fetchedAt;
        if (!sameSnapshot || !selected || !next || selected.name !== next.name
          || selected.region !== next.region || selected.place !== next.place) this.clearSelection();
        this.directory.set(data);
        if (!this.selected()) this.clearSelection();
        this.loading.set(false);
      },
      error: () => {
        // Only a successful API response may authorize a stale snapshot. A failed
        // refresh cannot keep showing data after the server stopped serving it.
        this.directory.set(null);
        this.clearSelection();
        this.loading.set(false);
        this.failed.set(true);
        if (restoreRetry) afterNextRender(() => {
          if (this.failed()) focusRetryIfLost(this.errorRetry()?.nativeElement);
        }, { injector: this.injector });
      },
    });
  }
  public filter<K extends keyof VenueFilters>(key: K, value: VenueFilters[K]) {
    this.filters.update(filters => ({ ...filters, [key]: value }));
    if (!this.selected()) this.clearSelection();
  }
  readonly sourceLanguage = venueSourceLanguage;
  public displayLabel(field: string, value: string): string {
    return venueDisplayLabel(field, value, key => this.locale.translate(key));
  }
  public legendLabel(label: string): string {
    return formatLegendLabel(label, key => this.locale.translate(key));
  }
  public linkLabel(field: (typeof this.linkFields)[number], link: string, index: number, total: number): string {
    return readableVenueLink(field, link, index, total, this.locale.translate('venues.shortLink'));
  }
  public clear() { this.filters.set({ ...emptyFilters }); }
  public selectVenue(id: string, source?: 'table' | 'list' | 'pin') {
    if (!this.filtered().some(venue => venue.id === id)) return;
    this.selectedId.set(id);
    const origin = source ? { id, source, mode: this.mode() } : null;
    this.returnOrigin = origin;
    if (!origin) return;
    afterNextRender(() => {
      // Only a deliberate selection may move focus, and never after the user cleared it.
      if (this.selectedId() === id && this.returnOrigin === origin && this.selected()) {
        this.detailsHeading()?.nativeElement.focus();
      }
    }, { injector: this.injector });
  }

  public returnToSelection() {
    // The table may recreate row nodes on any render. Resolve the same venue and
    // surface only after this interaction renders instead of storing a stale element.
    const origin = this.returnOrigin;
    afterNextRender(() => {
      const fallback = this.viewSwitch()?.nativeElement.querySelector<HTMLElement>('[aria-pressed="true"]');
      const target = origin && origin.mode === this.mode() && this.host
        ? Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[data-venue-id]')).find(element =>
          element.dataset['venueId'] === origin.id && element.dataset['venueSource'] === origin.source)
        : undefined;
      focusSelectionOrigin(target ?? null, fallback);
    }, { injector: this.injector });
  }

  private clearSelection() {
    this.selectedId.set(null);
    this.returnOrigin = null;
  }
}

// The originating control can disappear after a view or data change. Keep keyboard focus usable in either case.
export function focusSelectionOrigin(origin: HTMLElement | null, fallback?: HTMLElement | null) {
  (origin?.isConnected ? origin : fallback)?.focus();
}

// A failed, explicitly focused retry may replace its button. Never steal focus
// from a different control the visitor reached while the request was in flight.
export function focusRetryIfLost(button?: HTMLElement | null) {
  const doc = button?.ownerDocument;
  if (button && doc && (!doc.activeElement || doc.activeElement === doc.body)) button.focus();
}
