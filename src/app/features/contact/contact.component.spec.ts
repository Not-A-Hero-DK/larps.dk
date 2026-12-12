import { HOSTING_EMAIL, HostingEmail } from './hosting-email';

describe('HostingEmail', () => {
  const writeText = vi.fn<(text: string) => Promise<void>>();

  beforeEach(() => {
    writeText.mockReset();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  });

  it('copies the real hosting address and confirms copying only', async () => {
    writeText.mockResolvedValue(undefined);
    const contact = new HostingEmail();
    expect(contact.copyStatus()).toBeNull();
    await contact.copyAddress();
    expect(HOSTING_EMAIL).toBe('hosting@larps.dk');
    expect(writeText).toHaveBeenCalledWith(HOSTING_EMAIL);
    expect(contact.copyStatus()).toBe('copied');
  });

  it('shows manual copy instructions when clipboard is denied', async () => {
    writeText.mockRejectedValue(new Error('Clipboard denied'));
    const contact = new HostingEmail();
    await contact.copyAddress();
    expect(contact.copyStatus()).toBe('copyUnavailable');
  });
});
