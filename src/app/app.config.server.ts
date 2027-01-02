import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, RenderMode, ServerRoute, withRoutes } from '@angular/ssr';
import { PRERENDER_TRANSLATIONS } from './shared/services/locale.service';
import da from '../../public/assets/locales/da.json';
import en from '../../public/assets/locales/en.json';
import { appConfig } from './app.config';

const routes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'about', renderMode: RenderMode.Prerender },
  { path: 'projects', renderMode: RenderMode.Prerender },
  { path: 'contact', renderMode: RenderMode.Prerender },
  // Never load live venue data or Leaflet in the build. Other paths stay client-only.
  { path: '**', renderMode: RenderMode.Client },
];

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(routes)),
    provideHttpClient(),
    { provide: PRERENDER_TRANSLATIONS, useValue: { da, en } },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
