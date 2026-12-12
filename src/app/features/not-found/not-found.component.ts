import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';

@Component({
  selector: 'larp-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './not-found.component.html',
  imports: [RouterModule, TranslatePipe],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class NotFoundComponent {}
