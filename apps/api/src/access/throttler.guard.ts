import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { loadEnv } from '../config/env';

/** Rate limits per client IP. Tests may name a client with `x-test-client` (honoured only in tests). */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const headers = req.headers as Record<string, string | undefined> | undefined;
    const testClient = headers?.['x-test-client'];
    if (loadEnv().NODE_ENV === 'test' && testClient) return `test:${testClient}`;
    return String(req.ip ?? 'unknown');
  }
}

/** Limits named in the spec (1.6). ttl in milliseconds. */
export const RATE_LIMITS = {
  default: { limit: 120, ttl: 60_000 },
  login: { default: { limit: 10, ttl: 60_000 } },
  resetRequest: { default: { limit: 3, ttl: 600_000 } },
  resetConfirm: { default: { limit: 10, ttl: 60_000 } },
} as const;
