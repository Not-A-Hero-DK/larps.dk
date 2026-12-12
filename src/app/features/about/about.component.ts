import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';

@Component({
  selector: 'larp-about',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about.component.html',
  imports: [TranslatePipe, RouterLink],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class AboutComponent {}
