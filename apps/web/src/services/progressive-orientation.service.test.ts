import type { ProgressiveWorkspaceResponse } from '@oriachad/shared';
import { describe, expect, it, vi } from 'vitest';
import { apiFetch } from '@/lib/api';
import { progressiveOrientationService } from './progressive-orientation.service';

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
  apiFetchBlob: vi.fn(),
}));

const sampleWorkspace: ProgressiveWorkspaceResponse = {
  station: 'T1T2',
  readiness: [],
  draft: null,
  notes: [],
  handled: {},
  rules: [],
};

describe('progressiveOrientationService', () => {
  it('fetches workspace and normalizes arrays', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(sampleWorkspace);
    const res = await progressiveOrientationService.get('T1T2');
    expect(apiFetch).toHaveBeenCalledWith('/orientation/progressive?station=T1T2');
    expect(res).toEqual(sampleWorkspace);
  });

  it('builds minutes and cards URLs', () => {
    expect(progressiveOrientationService.minutesUrl('T1T2')).toBe('/orientation/progressive/minutes?station=T1T2');
    expect(progressiveOrientationService.cardsUrl('T1T2', 7)).toBe('/orientation/progressive/cards?station=T1T2&classId=7');
  });
});
