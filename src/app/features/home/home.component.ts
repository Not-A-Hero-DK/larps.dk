import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';
import { HostingEmail } from '../contact/hosting-email';
import { HOSTED_PROJECTS, ProjectCard } from '../projects/project-card';

@Component({
  selector: 'larp-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  imports: [TranslatePipe, RouterLink, HostingEmail, ProjectCard],
})
export class HomeComponent {
  readonly featuredProject = HOSTED_PROJECTS[0];
}
