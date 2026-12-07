import { describe, expect, it } from 'vitest';
import {
  classDesiresUpsertSchema,
  orientationOptionUpsertSchema,
  preOrientationOverrideDeleteQuerySchema,
  preOrientationOverrideUpsertSchema,
} from './pre-orientation';

const base = { station: 'T1', studentId: 3, reasonAr: 'قرار المجلس', version: 2 } as const;

describe('preOrientationOverrideUpsertSchema', () => {
  it('accepts a PROPOSAL override with an option', () => {
    expect(preOrientationOverrideUpsertSchema.safeParse({ ...base, phase: 'PROPOSAL', optionId: 7 }).success).toBe(true);
  });

  it('accepts a STATUS override without an option', () => {
    expect(preOrientationOverrideUpsertSchema.safeParse({ ...base, phase: 'STATUS', optionId: null }).success).toBe(true);
  });

  it('rejects a PLACEMENT override without an option', () => {
    const res = preOrientationOverrideUpsertSchema.safeParse({ ...base, phase: 'PLACEMENT', optionId: null });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0]?.message).toBe('OPTION_REQUIRED');
  });

  it('rejects a STATUS override with an option', () => {
    const res = preOrientationOverrideUpsertSchema.safeParse({ ...base, phase: 'STATUS', optionId: 7 });
    expect(res.error?.issues[0]?.message).toBe('OPTION_NOT_ALLOWED_FOR_STATUS');
  });

  it('requires the draft version and a reason', () => {
    expect(preOrientationOverrideUpsertSchema.safeParse({ ...base, phase: 'STATUS', optionId: null, version: undefined }).success).toBe(false);
    expect(preOrientationOverrideUpsertSchema.safeParse({ ...base, phase: 'STATUS', optionId: null, reasonAr: '  ' }).success).toBe(false);
  });
});

describe('preOrientationOverrideDeleteQuerySchema', () => {
  it('coerces the version from the query string', () => {
    expect(preOrientationOverrideDeleteQuerySchema.parse({ version: '4' })).toEqual({ version: 4 });
    expect(preOrientationOverrideDeleteQuerySchema.safeParse({ version: '0' }).success).toBe(false);
  });
});

describe('orientationOptionUpsertSchema', () => {
  const stream = { levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', targetStreamId: 1, targetSpecialtyId: null, nameAr: 'جذع مشترك علوم' } as const;

  it('accepts a 4AM stream option and defaults its order', () => {
    expect(orientationOptionUpsertSchema.parse(stream).orderIndex).toBe(0);
  });

  it('needs a source stream for 1AS and refuses one for 4AM', () => {
    expect(orientationOptionUpsertSchema.safeParse({ ...stream, levelCode: '1AS' }).error?.issues[0]?.message).toBe('SOURCE_STREAM_REQUIRED');
    expect(orientationOptionUpsertSchema.safeParse({ ...stream, sourceStreamCode: 'ST' }).error?.issues[0]?.message).toBe('NO_SOURCE_STREAM_FOR_4AM');
  });

  it('needs a target stream for a STREAM option and none for a vocational one', () => {
    expect(orientationOptionUpsertSchema.safeParse({ ...stream, targetStreamId: null }).error?.issues[0]?.message).toBe('TARGET_STREAM_REQUIRED');
    expect(orientationOptionUpsertSchema.safeParse({ ...stream, type: 'VOCATIONAL_TRAINING' }).error?.issues[0]?.message).toBe('NO_TARGET_FOR_VOCATIONAL');
    expect(orientationOptionUpsertSchema.safeParse({ ...stream, type: 'VOCATIONAL_TRAINING', targetStreamId: null }).success).toBe(true);
  });

  it('refuses another level and an empty name', () => {
    expect(orientationOptionUpsertSchema.safeParse({ ...stream, levelCode: '2AS' }).success).toBe(false);
    expect(orientationOptionUpsertSchema.safeParse({ ...stream, nameAr: '  ' }).success).toBe(false);
  });
});

describe('classDesiresUpsertSchema', () => {
  const wishes = [{ rank: 1, optionId: 4 }];
  it('refuses the same student twice in one class save', () => {
    const res = classDesiresUpsertSchema.safeParse({ items: [{ studentId: 7, wishes }, { studentId: 7, wishes: [] }] });
    expect(res.error?.issues[0]?.message).toBe('DUPLICATE_STUDENT');
    expect(classDesiresUpsertSchema.safeParse({ items: [{ studentId: 7, wishes }, { studentId: 8, wishes }] }).success).toBe(true);
  });

  it('defaults source to GRID and validates reasonAr length', () => {
    expect(classDesiresUpsertSchema.parse({ items: [] }).source).toBe('GRID');
    expect(
      classDesiresUpsertSchema.parse({
        source: 'ENTRY',
        items: [{ studentId: 7, wishes, reasonAr: 'بعد مقابلة' }],
      }).items[0]?.reasonAr,
    ).toBe('بعد مقابلة');
    expect(
      classDesiresUpsertSchema.safeParse({
        source: 'ENTRY',
        items: [{ studentId: 7, wishes, reasonAr: 'أ'.repeat(501) }],
      }).success,
    ).toBe(false);
  });
});
