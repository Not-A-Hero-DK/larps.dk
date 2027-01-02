import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable, InjectionToken, PLATFORM_ID, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

interface Translations {
  [key: string]: string | Translations;
}

// Only the server build provides these public, bundled locale files.
export const PRERENDER_TRANSLATIONS = new InjectionToken<Record<'en' | 'da', Translations>>('prerender translations');

@Injectable({ providedIn: 'root' })
export class LocaleService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly prerenderTranslations = inject(PRERENDER_TRANSLATIONS, { optional: true });
  private readonly translations = signal<Record<'en' | 'da', Translations>>({ en: {}, da: {} });

  public isDanish = signal<boolean>(true);
  constructor() {
    if (!this.browser) return;
    this.initializeLocale();

    effect(() => {
      this.document.documentElement.lang = this.isDanish() ? 'da' : 'en';
      localStorage.setItem('isDanish', this.isDanish() ? 'true' : 'false');
    });
  }

  private initializeLocale() {
    const isDanish = localStorage.getItem('isDanish');
    if (isDanish) {
      this.isDanish.set(isDanish === 'true');
    }
  }

  public async loadTranslations() {
    if (!this.browser) {
      if (!this.prerenderTranslations) throw new Error('Missing bundled prerender translations');
      this.translations.set(this.prerenderTranslations);
      return;
    }
    try {
      const [enTranslations, daTranslations] = await Promise.all([
        firstValueFrom(this.http.get<Translations>('/assets/locales/en.json?v=10')),
        firstValueFrom(this.http.get<Translations>('/assets/locales/da.json?v=10')),
      ]);

      this.translations.set({ en: enTranslations, da: daTranslations });
    } catch (error) {
      console.error('Failed to load translations:', error);
    }
  }

  public toggleLocale() {
    this.isDanish.update(current => !current);
  }

  public setDanishLocale(locale: boolean) {
    this.isDanish.set(locale);
  }

  public translate(key: string): string {
    const keys = key.split('.');
    let value: string | Translations = this.translations()[this.isDanish() ? 'da' : 'en'];

    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        return key; // Return key if translation not found
      }
    }

    return typeof value === 'string' ? value : key;
  }
}
