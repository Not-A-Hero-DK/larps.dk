import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@shared/pipes/tr.pipe';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'larp-footer',
  imports: [RouterModule, TranslatePipe],
  templateUrl: './footer.html',
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class Footer {}
