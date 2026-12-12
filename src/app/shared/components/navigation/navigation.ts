import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';
import { LocaleService, ThemeService } from '@shared/services';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'larp-navigation',
  imports: [CommonModule, RouterModule, TranslatePipe],
  templateUrl: './navigation.html',
})
export class Navigation {
  public isMobileMenuOpen = signal(false);
  public isDanish = inject(LocaleService).isDanish;
  public isDark = inject(ThemeService).isDark;
  public toggleLocale = inject(LocaleService).toggleLocale;
  public toggleTheme = inject(ThemeService).toggleTheme;

  public toggleMobileMenu() {
    this.isMobileMenuOpen.update(value => !value);
  }

  public closeMobileMenu() {
    this.isMobileMenuOpen.set(false);
  }
}
