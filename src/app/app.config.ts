import { provideHttpClient, withXhr } from '@angular/common/http';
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
import sharePages from '../../server/share-pages.json';
import {
  AboutComponent,
  ContactComponent,
  ProjectsComponent,
  HomeComponent,
  NotFoundComponent,
  PreviousProjectsComponent,
} from './features';

export const routes: Routes = [
  { path: '', title: sharePages['/'].title, component: HomeComponent },
  { path: 'venues', title: sharePages['/venues'].title, loadComponent: () => import('./features/venues/venues.component').then(module => module.VenuesComponent) },
  { path: 'projects', title: sharePages['/projects'].title, component: ProjectsComponent },
  { path: 'current-projects', redirectTo: 'projects', pathMatch: 'full' },
  { path: 'previous-projects', title: sharePages['/previous-projects'].title, component: PreviousProjectsComponent },
  { path: 'about', title: sharePages['/about'].title, component: AboutComponent },
  { path: 'contact', title: sharePages['/contact'].title, component: ContactComponent },
  { path: '**', title: 'Siden blev ikke fundet | LARPs.dk', component: NotFoundComponent },
];

function initializeApp(localeService: LocaleService): Promise<void> {
  return localeService.loadTranslations();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' })),
    provideHttpClient(withXhr()),
    provideAppInitializer(() => initializeApp(inject(LocaleService))),
    TranslatePipe,
  ],
};
