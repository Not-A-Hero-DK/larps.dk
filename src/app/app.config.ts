import { provideHttpClient } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, Routes, withInMemoryScrolling } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';
import { LocaleService } from '@shared/services';
import {
  AboutComponent,
  ContactComponent,
  CurrentProjectsComponent,
  HomeComponent,
  NotFoundComponent,
  PreviousProjectsComponent,
} from './features';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'venues', loadComponent: () => import('./features/venues/venues.component').then(module => module.VenuesComponent) },
  { path: 'current-projects', component: CurrentProjectsComponent },
  { path: 'previous-projects', component: PreviousProjectsComponent },
  { path: 'about', component: AboutComponent },
  { path: 'contact', component: ContactComponent },
  { path: '**', component: NotFoundComponent },
];

function initializeApp(localeService: LocaleService): Promise<void> {
  return localeService.loadTranslations();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' })),
    provideHttpClient(),
    provideAppInitializer(() => initializeApp(inject(LocaleService))),
    TranslatePipe,
  ],
};
