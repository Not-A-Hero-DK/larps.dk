import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@shared/pipes';
import { HOSTED_PROJECTS, ProjectCard } from './project-card';

@Component({
  selector: 'larp-projects',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projects.component.html',
  imports: [TranslatePipe, ProjectCard],
})
export class ProjectsComponent {
  readonly projects = HOSTED_PROJECTS;
}
