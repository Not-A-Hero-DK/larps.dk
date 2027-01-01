import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LocaleService } from './locale.service';

describe('LocaleService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('starts in Danish and persists English when toggled', () => {
    const service = TestBed.inject(LocaleService);
    expect(service.isDanish()).toBe(true);
    service.toggleLocale();
    TestBed.tick();
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('isDanish')).toBe('false');
  });

  it('restores a persisted locale before rendering', () => {
    localStorage.setItem('isDanish', 'false');
    expect(TestBed.inject(LocaleService).isDanish()).toBe(false);
  });

  it('loads both files and switches nested translations', async () => {
    const service = TestBed.inject(LocaleService);
    const http = TestBed.inject(HttpTestingController);
    const loaded = service.loadTranslations();
    http.expectOne('/assets/locales/en.json?v=10').flush({ nav: { home: 'Home' } });
    http.expectOne('/assets/locales/da.json?v=10').flush({ nav: { home: 'Forside' } });
    await loaded;
    expect(service.translate('nav.home')).toBe('Forside');
    service.setDanishLocale(false);
    expect(service.translate('nav.home')).toBe('Home');
    expect(service.translate('missing.key')).toBe('missing.key');
  });

  it('handles a failed locale fetch without rejecting startup', async () => {
    const service = TestBed.inject(LocaleService);
    const http = TestBed.inject(HttpTestingController);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const loaded = service.loadTranslations();
    http.expectOne('/assets/locales/en.json?v=10').flush({});
    http.expectOne('/assets/locales/da.json?v=10').flush(null, { status: 500, statusText: 'Error' });
    await loaded;
    expect(service.translate('nav.home')).toBe('nav.home');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
