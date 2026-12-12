import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@shared/pipes';
import { HostingEmail } from './hosting-email';

@Component({
  selector: 'larp-contact',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact.component.html',
  imports: [HostingEmail, TranslatePipe],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class ContactComponent {}
