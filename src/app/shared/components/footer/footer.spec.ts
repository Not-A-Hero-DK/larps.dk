import { Footer } from './footer';

describe('Footer', () => {
  it('creates a footer without requiring application state', () => {
    expect(new Footer()).toBeInstanceOf(Footer);
  });
});
