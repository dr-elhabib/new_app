import { AppError, ErrorCode } from '@oriachad/shared';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { newRefreshToken, signAccessToken, verifyAccessToken } from './tokens';

const env = { JWT_ACCESS_SECRET: 'unit-test-secret-0123456789abcdef', ACCESS_TOKEN_TTL: 900 };

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'none';
  } catch (e) {
    return e instanceof AppError ? e.code : 'other';
  }
}

describe('access tokens', () => {
  it('round-trips the user id and role', async () => {
    const token = await signAccessToken(42, 'ADVISER', env);
    await expect(verifyAccessToken(token, env)).resolves.toEqual({ userId: 42, role: 'ADVISER' });
  });

  it('reports an expired token as SESSION_EXPIRED', async () => {
    const token = await signAccessToken(42, 'ADVISER', env, -1);
    expect(await codeOf(verifyAccessToken(token, env))).toBe(ErrorCode.SESSION_EXPIRED);
  });

  it('reports a tampered token as UNAUTHENTICATED', async () => {
    const token = await signAccessToken(42, 'ADMIN', env);
    const tampered = token.slice(0, -2) + (token.endsWith('A') ? 'BB' : 'AA');
    expect(await codeOf(verifyAccessToken(tampered, env))).toBe(ErrorCode.UNAUTHENTICATED);
  });

  it('reports a token signed with another secret as UNAUTHENTICATED', async () => {
    const token = await signAccessToken(42, 'ADMIN', { ...env, JWT_ACCESS_SECRET: 'x'.repeat(32) });
    expect(await codeOf(verifyAccessToken(token, env))).toBe(ErrorCode.UNAUTHENTICATED);
  });
});

describe('newRefreshToken', () => {
  it('returns the SHA-256 hex of the token as its hash', () => {
    const { token, hash } = newRefreshToken();
    expect(hash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(token.length).toBeGreaterThanOrEqual(43);
  });
});
