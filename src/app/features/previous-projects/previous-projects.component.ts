import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';

@Component({
  selector: 'larp-previous-projects',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './previous-projects.component.html',
  imports: [RouterLink, TranslatePipe],
})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class PreviousProjectsComponent {}
