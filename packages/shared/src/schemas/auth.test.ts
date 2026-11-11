import { describe, expect, it } from 'vitest';
import { loginSchema, passwordSchema, signupSchema } from './auth';
import { phoneSchema } from './common';
import { SchoolType } from '../domain/enums';

describe('passwordSchema', () => {
  it('accepts a letter+digit password of 8+ chars', () => {
    expect(passwordSchema.safeParse('abcd1234').success).toBe(true);
  });
  it('rejects a short password', () => {
    expect(passwordSchema.safeParse('ab12').success).toBe(false);
  });
  it('rejects a letters-only password', () => {
    expect(passwordSchema.safeParse('abcdefgh').success).toBe(false);
  });
});

describe('phoneSchema', () => {
  it.each(['0551234567', '+213551234567', '0661234567'])('accepts %s', (p) => {
    expect(phoneSchema.safeParse(p).success).toBe(true);
  });
  it('rejects a landline-looking number', () => {
    expect(phoneSchema.safeParse('012345').success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('lowercases and trims the email', () => {
    const r = loginSchema.parse({ email: '  Amina@Example.DZ ', password: 'x' });
    expect(r.email).toBe('amina@example.dz');
    expect(r.rememberMe).toBe(false);
  });
});

describe('signupSchema', () => {
  it('requires a known school type', () => {
    const base = {
      fullName: 'Amina',
      phone: '0551234567',
      email: 'a@b.dz',
      password: 'abcd1234',
      establishmentId: 1,
    };
    expect(signupSchema.safeParse({ ...base, schoolType: SchoolType.SECONDARY }).success).toBe(
      true,
    );
    expect(signupSchema.safeParse({ ...base, schoolType: 'COLLEGE' }).success).toBe(false);
  });
});
