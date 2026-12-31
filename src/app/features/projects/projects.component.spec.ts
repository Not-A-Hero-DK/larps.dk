import { ProjectsComponent } from './projects.component';

describe('ProjectsComponent', () => {
  it('should create', () => {
    const component = new ProjectsComponent();
    expect(component.projects).toContainEqual(expect.objectContaining({ name: 'Altid Frejdig', year: 2026 }));
  });
});