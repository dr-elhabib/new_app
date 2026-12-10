import { describe, expect, it, vi } from 'vitest';
import { CaptureLevel } from '@oriachad/shared';
import { OfflineCasework } from '../offline-casework';
import * as log from './request-log';
import { buildSnapshot } from './snapshot';

describe('buildSnapshot', () => {
  it('fills context from location, help key and selected year', async () => {
    vi.spyOn(OfflineCasework, 'countAllUnsent').mockResolvedValueOnce(2);
    window.history.pushState({}, '', '/data/grades/grid?class=1');

    const snap = await buildSnapshot(
      { id: 42, role: 'ADVISER', establishmentId: 7, schoolType: 'SECONDARY' },
      CaptureLevel.FULL,
      '0.4.0',
    );

    expect(snap.context.url).toBe('/data/grades/grid?class=1');
    expect(snap.context.route).toBe('/data/grades/grid');
    expect(snap.context.helpScreenKey).toBe('grades.grid');
    expect(snap.offline.pendingCasework).toBe(2);
    expect(snap.app.version).toBe('0.4.0');
  });

  it('still builds a snapshot when a recorded body cannot be serialised', async () => {
    vi.spyOn(OfflineCasework, 'countAllUnsent').mockResolvedValueOnce(0);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    vi.spyOn(log, 'getRequestLog').mockReturnValueOnce([
      { at: '2026-12-10T10:00:00.000Z', method: 'GET', path: '/students', status: 200,
        durationMs: 5, errorCode: null, requestId: null, responseBody: cyclic },
    ]);

    const snap = await buildSnapshot(
      { id: 1, role: 'ADVISER', establishmentId: null, schoolType: null },
      CaptureLevel.FULL,
      null,
    );

    expect(snap.requests).toEqual([]);
    expect(snap.truncated).toBe(true);
    expect(snap.context.route).toBeTruthy();
  });
});
