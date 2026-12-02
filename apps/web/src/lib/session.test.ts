import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { documentDraftKey } from './document-drafts';
import { logout } from './session';

vi.mock('./api', () => ({ apiFetch: vi.fn().mockResolvedValue(undefined) }));

vi.mock('./offline-casework', () => ({
  OfflineCasework: Object.assign(
    vi.fn().mockImplementation(() => ({ wipe: vi.fn().mockResolvedValue(undefined) })),
    { countAllUnsent: vi.fn().mockResolvedValue(0) },
  ),
}));

describe('logout', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, assign: vi.fn() },
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', { value: originalLocation, configurable: true });
    window.localStorage.clear();
  });

  it('forgets the studio drafts kept on this device', async () => {
    window.localStorage.setItem(documentDraftKey(7, 'monthly:2026-11'), '{"overrides":{},"hidden":["cover"]}');

    await logout();

    expect(window.localStorage.getItem(documentDraftKey(7, 'monthly:2026-11'))).toBeNull();
    expect(window.location.assign).toHaveBeenCalledWith('/login');
  });
});
