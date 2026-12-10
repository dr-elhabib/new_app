import { describe, expect, it } from 'vitest';
import { CaptureLevel, type HelpdeskSnapshot } from '../../schemas/helpdesk';
import {
  applyCaptureLevel,
  capSnapshotSize,
  extractReportFacts,
  HELPDESK_LIMITS,
  redactSecrets,
} from './snapshot';

function baseSnapshot(overrides: Partial<HelpdeskSnapshot> = {}): HelpdeskSnapshot {
  return {
    schemaVersion: 1,
    captureLevel: CaptureLevel.FULL,
    capturedAt: '2026-12-10T09:41:12.512Z',
    app: { version: '0.8.0' },
    user: { id: 1, role: 'ADVISER', establishmentId: 7, schoolType: 'SECONDARY' },
    context: {
      url: '/data/students?q=Ali&class=3',
      route: '/data/students',
      helpScreenKey: 'students.list',
      selectedSchoolYearId: 3,
      online: true,
    },
    environment: {
      userAgent: 'Mozilla/5.0',
      language: 'ar',
      timeZone: 'Africa/Algiers',
      viewport: { w: 1366, h: 768, dpr: 1 },
    },
    requests: [],
    errors: [],
    offline: { pendingCasework: 0 },
    truncated: false,
    ...overrides,
  };
}

describe('helpdesk snapshot domain', () => {
  it('redacts nested secret keys in arrays and objects', () => {
    const input = {
      a: [{ password: 'x' }],
      b: { resetToken: 't', Authorization: 'y' },
      name: 'n',
    };
    const out = redactSecrets(input);
    expect(out).toEqual({
      a: [{ password: '[redacted]' }],
      b: { resetToken: '[redacted]', Authorization: '[redacted]' },
      name: 'n',
    });
    expect(input.a[0]!.password).toBe('x');
  });

  it('FULL keeps bodies but drops /auth bodies', () => {
    const snap = baseSnapshot({
      requests: [
        {
          at: '2026-12-10T09:40:00.000Z',
          method: 'GET',
          path: '/students',
          status: 200,
          durationMs: 20,
          errorCode: null,
          requestId: null,
          responseBody: [{ id: 1 }],
        },
        {
          at: '2026-12-10T09:40:01.000Z',
          method: 'POST',
          path: '/auth/refresh',
          status: 200,
          durationMs: 10,
          errorCode: null,
          requestId: null,
          requestBody: { refresh: '1' },
          responseBody: { token: 'secret' },
        },
      ],
    });
    const out = applyCaptureLevel(snap, CaptureLevel.FULL);
    expect(out.requests[0]!.responseBody).toEqual([{ id: 1 }]);
    expect('requestBody' in out.requests[1]!).toBe(false);
    expect('responseBody' in out.requests[1]!).toBe(false);
  });

  it('TECHNICAL drops all bodies and redacts q/search values', () => {
    const snap = baseSnapshot({
      requests: [
        {
          at: '2026-12-10T09:40:00.000Z',
          method: 'GET',
          path: '/students?search=Ahmed&page=1',
          status: 200,
          durationMs: 20,
          errorCode: null,
          requestId: null,
          requestBody: { a: 1 },
          responseBody: { b: 2 },
        },
      ],
    });
    const out = applyCaptureLevel(snap, CaptureLevel.TECHNICAL);
    expect(out.captureLevel).toBe(CaptureLevel.TECHNICAL);
    expect('requestBody' in out.requests[0]!).toBe(false);
    expect('responseBody' in out.requests[0]!).toBe(false);

    const ctxUrl = new URL(out.context.url, 'http://x');
    expect(ctxUrl.searchParams.get('q')).toBe('[redacted]');
    expect(ctxUrl.searchParams.get('class')).toBe('3');

    const reqUrl = new URL(out.requests[0]!.path, 'http://x');
    expect(reqUrl.searchParams.get('search')).toBe('[redacted]');
    expect(reqUrl.searchParams.get('page')).toBe('1');
  });

  it('capSnapshotSize drops oldest requests first and flags truncated', () => {
    const big = 'x'.repeat(80_000);
    const smallSnap = baseSnapshot({
      requests: [
        {
          at: '2026-12-10T09:40:00.000Z',
          method: 'GET',
          path: '/ok',
          status: 200,
          durationMs: 10,
          errorCode: null,
          requestId: null,
          responseBody: { ok: true },
        },
      ],
    });
    expect(capSnapshotSize(smallSnap).truncated).toBe(false);

    const huge = 'x'.repeat(250_000);
    const snap = baseSnapshot({
      requests: Array.from({ length: 30 }, (_, i) => ({
        at: `2026-12-10T09:40:${String(i).padStart(2, '0')}.000Z`,
        method: 'GET',
        path: `/r/${i}`,
        status: 200,
        durationMs: 10,
        errorCode: null,
        requestId: null,
        responseBody: i === 29 ? { last: true } : { big: huge, pad: big },
      })),
    });
    const capped = capSnapshotSize(snap, {
      ...HELPDESK_LIMITS,
      bodyBytes: 300_000,
      snapshotBytes: 500_000,
    });
    expect(capped.truncated).toBe(true);
    expect(new TextEncoder().encode(JSON.stringify(capped)).length).toBeLessThanOrEqual(500_000);
    expect(capped.requests.at(-1)?.path).toBe('/r/29');
  });

  it('extractReportFacts returns distinct newest-first codes', () => {
    const snap = baseSnapshot({
      requests: [
        {
          at: '1',
          method: 'GET',
          path: '/1',
          status: 400,
          durationMs: 1,
          errorCode: 'VALIDATION',
          requestId: null,
        },
        {
          at: '2',
          method: 'GET',
          path: '/2',
          status: 500,
          durationMs: 1,
          errorCode: 'UNKNOWN',
          requestId: null,
        },
        {
          at: '3',
          method: 'GET',
          path: '/3',
          status: 400,
          durationMs: 1,
          errorCode: 'VALIDATION',
          requestId: null,
        },
        {
          at: '4',
          method: 'GET',
          path: '/4',
          status: 404,
          durationMs: 1,
          errorCode: 'NOT_FOUND',
          requestId: null,
        },
      ],
    });
    expect(extractReportFacts(snap)).toEqual({
      route: '/data/students',
      helpScreenKey: 'students.list',
      errorCodes: ['NOT_FOUND', 'VALIDATION', 'UNKNOWN'],
    });
  });
});
