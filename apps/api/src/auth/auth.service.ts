import { Inject, Injectable } from '@nestjs/common';
import {
  AccountStatus,
  AppError,
  ErrorCode,
  type LoginInput,
  type PublicUser,
  type SessionInfo,
  UsageEvent,
  UserRole,
} from '@oriachad/shared';
import argon2 from 'argon2';
import { and, eq, isNull } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { SchoolYearService } from '../access/school-year.service';
import { loadEnv } from '../config/env';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { refreshTokens, users } from '../db/schema/index';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsageService } from '../telemetry/usage.service';
import { newRefreshToken, sha256Hex, signAccessToken } from './tokens';


/** A refresh token re-presented within this window was rotated by another tab, not stolen. */
export const REFRESH_REUSE_GRACE_MS = 30_000;

export interface IssuedTokens {
  access: string;
  refresh: string;
  persistent: boolean;
}

type UserRow = typeof users.$inferSelect;

export function toPublicUser(u: UserRow): PublicUser {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    schoolType: u.schoolType,
    establishmentId: u.establishmentId,
    canEditPastYears: u.canEditPastYears ?? false,
  };
}

let dummyHash: Promise<string> | null = null;
/** Verifying against a dummy hash keeps "unknown email" as slow as "wrong password". */
function getDummyHash(): Promise<string> {
  dummyHash ??= argon2.hash('dummy-password-for-timing-0');
  return dummyHash;
}

@Injectable()
export class AuthService {
  private readonly env = loadEnv();

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly years: SchoolYearService,
    private readonly subscriptions: SubscriptionsService,
    private readonly usage?: UsageService,
  ) {}


  async login(input: LoginInput): Promise<{ session: SessionInfo; tokens: IssuedTokens }> {
    const [user] = await this.db.select().from(users).where(eq(users.email, input.email)).limit(1);
    if (!user) {
      await argon2.verify(await getDummyHash(), input.password);
      throw new AppError(ErrorCode.INVALID_CREDENTIALS);
    }
    if (!(await argon2.verify(user.passwordHash, input.password))) {
      throw new AppError(ErrorCode.INVALID_CREDENTIALS);
    }
    if (user.status === AccountStatus.SUSPENDED) throw new AppError(ErrorCode.ACCOUNT_NOT_ACTIVE);

    this.usage?.record(UsageEvent.SIGN_IN, user.id);
    const tokens = await this.issue(user, randomUUID(), input.rememberMe);
    return { session: await this.sessionFor(user), tokens };
  }

  /**
   * Rotate a refresh token. Returns null when another tab rotated this token a
   * moment ago: the browser already holds the new cookies, so nothing is issued.
   */
  async refresh(token: string | undefined): Promise<IssuedTokens | null> {
    if (!token) throw new AppError(ErrorCode.SESSION_EXPIRED);
    const now = new Date();
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256Hex(token)))
      .limit(1);
    if (!row) throw new AppError(ErrorCode.SESSION_EXPIRED);

    if (row.revokedAt) {
      if (row.replacedAt && now.getTime() - row.replacedAt.getTime() < REFRESH_REUSE_GRACE_MS) {
        return null;
      }
      await this.revokeFamily(row.familyId);
      throw new AppError(ErrorCode.SESSION_EXPIRED);
    }
    if (row.expiresAt <= now) throw new AppError(ErrorCode.SESSION_EXPIRED);

    const [user] = await this.db.select().from(users).where(eq(users.id, row.userId)).limit(1);
    if (!user || user.status === AccountStatus.SUSPENDED) {
      await this.revokeFamily(row.familyId);
      throw new AppError(ErrorCode.SESSION_EXPIRED);
    }

    const rotated = await this.db
      .update(refreshTokens)
      .set({ revokedAt: now, replacedAt: now })
      .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.revokedAt)))
      .returning();
    if (rotated.length === 0) return null; // lost a race with another tab

    return this.issue(user, row.familyId, row.persistent);
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    const [row] = await this.db
      .select({ familyId: refreshTokens.familyId })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256Hex(token)))
      .limit(1);
    if (row) await this.revokeFamily(row.familyId);
  }

  async me(userId: number): Promise<SessionInfo> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw new AppError(ErrorCode.UNAUTHENTICATED);
    return this.sessionFor(user);
  }

  /** Revoke every live refresh token of a user (password reset, suspension). */
  async revokeAllForUser(userId: number): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
  }

  async issue(user: UserRow, familyId: string, persistent: boolean): Promise<IssuedTokens> {
    const { token, hash } = newRefreshToken();
    await this.db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: hash,
      familyId,
      persistent,
      expiresAt: new Date(Date.now() + this.env.REFRESH_TOKEN_TTL * 1000),
    });
    return {
      access: await signAccessToken(user.id, user.role, this.env),
      refresh: token,
      persistent,
    };
  }

  async sessionFor(user: UserRow): Promise<SessionInfo> {
    const subscription =
      user.role === UserRole.ADVISER ? await this.subscriptions.statusOf(user.id) : null;
    return {
      user: toPublicUser(user),
      currentYearId: await this.years.currentYearId(),
      subscription,
    };
  }

}
