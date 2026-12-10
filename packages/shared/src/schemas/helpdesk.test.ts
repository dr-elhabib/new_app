import { describe, expect, it } from 'vitest';
import {
  CaptureLevel,
  helpdeskChatMessageCreateSchema,
  helpdeskReportCreateSchema,
  helpdeskReportListQuerySchema,
  helpdeskSnapshotSchema,
} from './helpdesk';

describe('helpdesk schemas', () => {
  it('report create trims and bounds subject', () => {
    expect(() =>
      helpdeskReportCreateSchema.parse({ subject: '', description: 'desc' }),
    ).toThrow();
    expect(() =>
      helpdeskReportCreateSchema.parse({ subject: 'a'.repeat(121), description: 'desc' }),
    ).toThrow();
    expect(
      helpdeskReportCreateSchema.parse({ subject: '  x ', description: '  desc  ' }),
    ).toEqual({ subject: 'x', description: 'desc' });
  });

  it('chat message rejects 2001 chars', () => {
    expect(() =>
      helpdeskChatMessageCreateSchema.parse({ body: 'a'.repeat(2001) }),
    ).toThrow();
    expect(
      helpdeskChatMessageCreateSchema.parse({ body: 'مرحبا', helpScreenKey: 'grades.grid' }),
    ).toEqual({ body: 'مرحبا', helpScreenKey: 'grades.grid' });
  });

  it("list query maps archived '1' to true and defaults to false", () => {
    expect(helpdeskReportListQuerySchema.parse({})).toEqual({ archived: false });
    expect(helpdeskReportListQuerySchema.parse({ archived: '0' })).toEqual({ archived: false });
    expect(helpdeskReportListQuerySchema.parse({ archived: '1' })).toEqual({ archived: true });
  });

  it('snapshot schema accepts the spec example and rejects schemaVersion 2', () => {
    const valid = {
      schemaVersion: 1,
      captureLevel: CaptureLevel.FULL,
      capturedAt: '2026-12-10T09:41:12.512Z',
      app: { version: '0.8.0' },
      user: { id: 42, role: 'ADVISER', establishmentId: 7, schoolType: 'SECONDARY' },
      context: {
        url: '/data/grades/grid?class=12&term=T2',
        route: '/data/grades/grid',
        helpScreenKey: 'grades.grid',
        selectedSchoolYearId: 3,
        online: true,
      },
      environment: {
        userAgent: 'Mozilla/5.0',
        language: 'ar',
        timeZone: 'Africa/Algiers',
        viewport: { w: 1366, h: 768, dpr: 1 },
      },
      requests: [
        {
          at: '2026-12-10T09:41:10.000Z',
          method: 'GET',
          path: '/grades/grid?class=12&term=T2',
          status: 500,
          durationMs: 812,
          errorCode: 'UNKNOWN',
          requestId: 'req-1',
          responseBody: { error: true },
        },
      ],
      errors: [
        { at: '2026-12-10T09:41:11.000Z', kind: 'uncaught', message: 'boom', stack: null },
      ],
      offline: { pendingCasework: 2 },
      truncated: false,
    };

    expect(helpdeskSnapshotSchema.parse(valid)).toEqual(valid);
    expect(() =>
      helpdeskSnapshotSchema.parse({ ...valid, schemaVersion: 2 }),
    ).toThrow();
  });
});
