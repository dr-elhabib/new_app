import type { CookieOptions, Response } from 'express';
import type { Env } from '../config/env';

export const ACCESS_COOKIE = 'oa_at';
export const REFRESH_COOKIE = 'oa_rt';
/** Holds no secret: it only tells the Next middleware a session exists. */
export const SESSION_COOKIE = 'oa_s';

const REFRESH_PATH = '/api/auth';

type CookieEnv = Pick<Env, 'NODE_ENV' | 'COOKIE_SECURE' | 'ACCESS_TOKEN_TTL' | 'REFRESH_TOKEN_TTL'>;

function base(env: CookieEnv): CookieOptions {
  return { httpOnly: true, secure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production' };
}

export function setSessionCookies(
  res: Response,
  tokens: { access: string; refresh: string; persistent: boolean },
  env: CookieEnv,
): void {
  const longLived = tokens.persistent ? { maxAge: env.REFRESH_TOKEN_TTL * 1000 } : {};
  res.cookie(ACCESS_COOKIE, tokens.access, {
    ...base(env),
    sameSite: 'lax',
    path: '/',
    maxAge: env.ACCESS_TOKEN_TTL * 1000,
  });
  res.cookie(REFRESH_COOKIE, tokens.refresh, {
    ...base(env),
    sameSite: 'strict',
    path: REFRESH_PATH,
    ...longLived,
  });
  res.cookie(SESSION_COOKIE, '1', { ...base(env), sameSite: 'lax', path: '/', ...longLived });
}

export function clearSessionCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_COOKIE, { path: REFRESH_PATH });
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}
