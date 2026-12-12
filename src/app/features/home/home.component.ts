import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';
import { HostingEmail } from '../contact/hosting-email';

@Component({
  selector: 'larp-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  imports: [TranslatePipe, RouterLink, HostingEmail],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class HomeComponent {}
