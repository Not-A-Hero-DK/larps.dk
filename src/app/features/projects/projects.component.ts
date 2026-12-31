import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@shared/pipes';
import { HOSTED_PROJECTS, ProjectCard } from './project-card';

@Component({
  selector: 'larp-projects',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projects.component.html',
  imports: [RouterLink, TranslatePipe, ProjectCard],
})
export class ProjectsComponent {
  readonly projects = HOSTED_PROJECTS;
}
