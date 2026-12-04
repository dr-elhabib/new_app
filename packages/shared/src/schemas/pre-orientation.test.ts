import { describe, expect, it } from 'vitest';
import {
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
