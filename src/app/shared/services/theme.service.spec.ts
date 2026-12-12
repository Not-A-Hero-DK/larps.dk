import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('toggles and persists the rendered theme', () => {
    const service = TestBed.inject(ThemeService);
    expect(service.isDark()).toBe(true);
    service.toggleTheme();
    TestBed.tick();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('isDarkTheme')).toBe('false');
  });

  it.each(['true', 'false'])('restores stored preference %s', stored => {
    localStorage.setItem('isDarkTheme', stored);
    expect(TestBed.inject(ThemeService).isDark()).toBe(stored === 'true');
  });

  it('follows a light system preference when no choice is stored', () => {
    const match = vi.spyOn(window, 'matchMedia').mockImplementationOnce(query => ({
      ...{ matches: true, media: query, onchange: null },
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    }));
    expect(TestBed.inject(ThemeService).isDark()).toBe(false);
    match.mockRestore();
  });
});
