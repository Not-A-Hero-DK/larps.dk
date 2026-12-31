import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@shared/pipes';

interface HostedProject {
  name: string;
  year: number;
  descriptionKey: string;
  website: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
}

export const HOSTED_PROJECTS: readonly HostedProject[] = [
  {
    name: 'Altid Frejdig',
    year: 2026,
    descriptionKey: 'projects.altidFrejdigDescription',
    website: 'https://altidfrejdig.larps.dk/',
    image: '/assets/projects/altid-frejdig-homepage.jpg',
    imageWidth: 835,
    imageHeight: 436,
  },
];

@Component({
  selector: 'larp-project-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  templateUrl: './project-card.html',
})
export class ProjectCard {
  readonly project = input.required<HostedProject>();
  readonly headingLevel = input<2 | 3>(2);
}
