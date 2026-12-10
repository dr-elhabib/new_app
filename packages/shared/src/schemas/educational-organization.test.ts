import { describe, expect, it } from 'vitest';
import {
  organizationOverrideInputSchema,
  organizationSettingsBodySchema,
  rowKeySchema,
} from './educational-organization';

describe('educational-organization schemas', () => {
  it('parses an empty body into the defaults', () => {
    const parsed = organizationSettingsBodySchema.parse({ general: {} });
    expect(parsed.general).toEqual({
      defaultMaxPerGroup: 40,
      minGroupSize: 20,
      overcrowdingTolerance: 0,
      rooms: null,
    });
    expect(parsed.rows).toEqual({});
    expect(parsed.extraRows).toEqual([]);
    expect(parsed.feeders).toEqual([]);
    expect(parsed.flows).toEqual({});
  });

  it('rejects maxPerGroup 0', () => {
    const res = organizationSettingsBodySchema.safeParse({
      general: {},
      rows: {
        '2AM||': {
          open: true,
          admissionAverage: null,
          maxAge: null,
          maxRepeats: null,
          expectedExamPassRate: null,
          maxPerGroup: 0,
          approvedGroups: null,
          expectedIncoming: null,
          expectedOutgoing: null,
        },
      },
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0]?.path).toEqual(['rows', '2AM||', 'maxPerGroup']);
    }
  });

  it('rejects a feeder with expectedPass above registered', () => {
    const res = organizationSettingsBodySchema.safeParse({
      general: {},
      feeders: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          nameAr: 'ابتدائية النور',
          registered: 50,
          expectedPass: 51,
          enrolHerePct: 80,
          toST: null,
          toL: null,
        },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0]?.path).toEqual(['feeders', 0, 'expectedPass']);
    }
  });

  it('rejects toST + toL above expectedPass', () => {
    const res = organizationSettingsBodySchema.safeParse({
      general: {},
      feeders: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          nameAr: 'متوسطة الأمل',
          registered: 100,
          expectedPass: 80,
          enrolHerePct: null,
          toST: 50,
          toL: 31,
        },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0]?.path).toEqual(['feeders', 0, 'toST']);
    }
  });

  it('rejects a malformed row key', () => {
    expect(rowKeySchema.safeParse('2am||').success).toBe(false);
    expect(rowKeySchema.safeParse('2AM|ST').success).toBe(false);
    expect(rowKeySchema.safeParse('2AS|TM|ENG_CIV').success).toBe(true);
  });

  it('override: MODIFIED needs a value, REJECTED needs null, reason is required', () => {
    expect(
      organizationOverrideInputSchema.safeParse({
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'MODIFIED',
        value: null,
        reasonAr: 'سبب',
      }).success,
    ).toBe(false);

    expect(
      organizationOverrideInputSchema.safeParse({
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'REJECTED',
        value: 1,
        reasonAr: 'سبب',
      }).success,
    ).toBe(false);

    expect(
      organizationOverrideInputSchema.safeParse({
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'REJECTED',
        value: null,
        reasonAr: '   ',
      }).success,
    ).toBe(false);

    expect(
      organizationOverrideInputSchema.safeParse({
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'MODIFIED',
        value: 2,
        reasonAr: 'موافقة جزئية',
      }).success,
    ).toBe(true);
  });
});
