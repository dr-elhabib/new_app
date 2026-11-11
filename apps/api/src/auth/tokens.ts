import { AppError, ErrorCode, UserRole } from '@oriachad/shared';
import { createHash, randomBytes } from 'node:crypto';
import { errors as joseErrors, jwtVerify, SignJWT } from 'jose';
import type { Env } from '../config/env';

const encoder = new TextEncoder();

/** Short-lived access token (HS256). Only the user id and role travel in it. */
export async function signAccessToken(
  userId: number,
  role: UserRole,
  env: Pick<Env, 'JWT_ACCESS_SECRET' | 'ACCESS_TOKEN_TTL'>,
  ttlSeconds: number = env.ACCESS_TOKEN_TTL,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuedAt(now)
    .setExpirationTime(now + ttlSeconds)
    .sign(encoder.encode(env.JWT_ACCESS_SECRET));
}

export async function verifyAccessToken(
  token: string,
  env: Pick<Env, 'JWT_ACCESS_SECRET'>,
): Promise<{ userId: number; role: UserRole }> {
  try {
    const { payload } = await jwtVerify(token, encoder.encode(env.JWT_ACCESS_SECRET), {
      algorithms: ['HS256'],
    });
    const userId = Number(payload.sub);
    const role = payload.role;
    if (!Number.isInteger(userId) || (role !== UserRole.ADVISER && role !== UserRole.ADMIN)) {
      throw new AppError(ErrorCode.UNAUTHENTICATED);
    }
    return { userId, role };
  } catch (err) {
    if (err instanceof joseErrors.JWTExpired) throw new AppError(ErrorCode.SESSION_EXPIRED);
    if (err instanceof AppError) throw err;
    throw new AppError(ErrorCode.UNAUTHENTICATED);
  }
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Opaque refresh token. Only its SHA-256 hash is stored. */
export function newRefreshToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: sha256Hex(token) };
}
