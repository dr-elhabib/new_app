import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

const valid = {
  DATABASE_MODE: 'postgres',
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'change-me-access',
  JWT_REFRESH_SECRET: 'change-me-refresh',
};
const strong = {
  ...valid,
  NODE_ENV: 'production',
  JWT_ACCESS_SECRET: 'a'.repeat(32) + 'access',
  JWT_REFRESH_SECRET: 'b'.repeat(32) + 'refresh',
};

describe('parseEnv', () => {
  it('accepts the .env.example values in development', () => {
    expect(parseEnv({ ...valid, NODE_ENV: 'development' }).API_PORT).toBe(4000);
  });

  it('accepts embedded mode without DATABASE_URL', () => {
    expect(
      parseEnv({ ...valid, DATABASE_MODE: 'embedded', DATABASE_URL: undefined }).DATABASE_MODE,
    ).toBe('embedded');
  });

  it('requires DATABASE_URL when postgres mode is active', () => {
    expect(() => parseEnv({ ...valid, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it('accepts strong, distinct secrets in production', () => {
    expect(parseEnv(strong).NODE_ENV).toBe('production');
  });

  it('rejects a change-me secret in production', () => {
    expect(() =>
      parseEnv({ ...strong, JWT_ACCESS_SECRET: 'change-me-access-xxxxxxxxxxxxxxxxxxxx' }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects a secret shorter than 32 characters in production', () => {
    expect(() => parseEnv({ ...strong, JWT_REFRESH_SECRET: 'short-but-not-change-me' })).toThrow(
      /JWT_REFRESH_SECRET/,
    );
  });

  it('rejects identical access and refresh secrets in production', () => {
    expect(() => parseEnv({ ...strong, JWT_REFRESH_SECRET: strong.JWT_ACCESS_SECRET })).toThrow(
      /JWT_REFRESH_SECRET/,
    );
  });
});
