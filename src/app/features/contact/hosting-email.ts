import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TranslatePipe } from '@shared/pipes';

export const HOSTING_EMAIL = 'hosting@larps.dk';

@Component({
  selector: 'larp-hosting-email',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hosting-email.html',
  imports: [TranslatePipe],
})
export class HostingEmail {
  public readonly email = HOSTING_EMAIL;
  public readonly copyStatus = signal<'copied' | 'copyUnavailable' | null>(null);

  public async copyAddress(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.email);
      this.copyStatus.set('copied');
    } catch {
      this.copyStatus.set('copyUnavailable');
    }
  }
}
