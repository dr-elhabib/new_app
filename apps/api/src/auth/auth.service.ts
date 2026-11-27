import { Injectable } from '@nestjs/common';
import {
  type AccountProfileUpdateInput,
  AccountStatus,
  AppError,
  type ChangePasswordInput,
  ErrorCode,
  type LoginInput,
  type PublicUser,
  type SessionInfo,
  UsageEvent,
  UserRole,
} from '@oriachad/shared';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { SchoolYearService } from '../access/school-year.service';
import { AuditService } from '../common/audit.service';
import { loadEnv } from '../config/env';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsageService } from '../telemetry/usage.service';
import { AuthRepository, type AuthUserRow } from './auth.repository';
import { newRefreshToken, sha256Hex, signAccessToken } from './tokens';

/** A refresh token re-presented within this window was rotated by another tab, not stolen. */
export const REFRESH_REUSE_GRACE_MS = 30_000;

export interface IssuedTokens {
  access: string;
  refresh: string;
  persistent: boolean;
}

export function toPublicUser(u: AuthUserRow): PublicUser {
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
    private readonly repo: AuthRepository,
    private readonly years: SchoolYearService,
    private readonly subscriptions: SubscriptionsService,
    private readonly audit: AuditService,
    private readonly usage?: UsageService,
  ) {}

  async login(input: LoginInput): Promise<{ session: SessionInfo; tokens: IssuedTokens }> {
    const user = await this.repo.findUserByEmail(this.repo.executor, input.email);
    if (!user) {
      await argon2.verify(await getDummyHash(), input.password);
      await this.audit.record(undefined, {
        actorUserId: null,
        action: 'AUTH_LOGIN_FAILED',
        meta: JSON.stringify({ reason: 'unknown_user' }),
      });
      throw new AppError(ErrorCode.INVALID_CREDENTIALS);
    }
    if (!(await argon2.verify(user.passwordHash, input.password))) {
      await this.audit.record(undefined, {
        actorUserId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'user',
        targetId: String(user.id),
        meta: JSON.stringify({ reason: 'invalid_password' }),
      });
      throw new AppError(ErrorCode.INVALID_CREDENTIALS);
    }
    if (user.status === AccountStatus.SUSPENDED) {
      await this.audit.record(undefined, {
        actorUserId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'user',
        targetId: String(user.id),
        meta: JSON.stringify({ reason: 'suspended' }),
      });
      throw new AppError(ErrorCode.ACCOUNT_NOT_ACTIVE);
    }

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
    const row = await this.repo.findRefreshTokenByHash(this.repo.executor, sha256Hex(token));
    if (!row) throw new AppError(ErrorCode.SESSION_EXPIRED);

    if (row.revokedAt) {
      if (row.replacedAt && now.getTime() - row.replacedAt.getTime() < REFRESH_REUSE_GRACE_MS) {
        return null;
      }
      await this.repo.revokeFamily(this.repo.executor, row.familyId);
      await this.audit.record(undefined, {
        actorUserId: row.userId,
        action: 'AUTH_REFRESH_REUSE_DETECTED',
        targetType: 'user',
        targetId: String(row.userId),
      });
      throw new AppError(ErrorCode.SESSION_EXPIRED);
    }
    if (row.expiresAt <= now) throw new AppError(ErrorCode.SESSION_EXPIRED);

    const user = await this.repo.findUserById(this.repo.executor, row.userId);
    if (!user || user.status === AccountStatus.SUSPENDED) {
      await this.repo.revokeFamily(this.repo.executor, row.familyId);
      await this.audit.record(undefined, {
        actorUserId: row.userId,
        action: 'AUTH_REFRESH_REUSE_DETECTED',
        targetType: 'user',
        targetId: String(row.userId),
      });
      throw new AppError(ErrorCode.SESSION_EXPIRED);
    }

    const rotated = await this.repo.rotateRefreshToken(this.repo.executor, row.id, now);
    if (rotated.length === 0) return null; // lost a race with another tab

    return this.issue(user, row.familyId, row.persistent);
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    const row = await this.repo.findRefreshTokenByHash(this.repo.executor, sha256Hex(token));
    if (row) await this.repo.revokeFamily(this.repo.executor, row.familyId);
  }

  async me(userId: number): Promise<SessionInfo> {
    const user = await this.repo.findUserById(this.repo.executor, userId);
    if (!user) throw new AppError(ErrorCode.UNAUTHENTICATED);
    return this.sessionFor(user);
  }

  async updateAccount(userId: number, input: AccountProfileUpdateInput): Promise<PublicUser> {
    const user = await this.repo.findUserById(this.repo.executor, userId);
    if (!user) throw new AppError(ErrorCode.UNAUTHENTICATED);

    await this.repo.updateUser(this.repo.executor, userId, {
      fullName: input.fullName,
      phone: input.phone,
      updatedAt: new Date(),
    });

    const updated = await this.repo.findUserById(this.repo.executor, userId);
    if (!updated) throw new AppError(ErrorCode.UNAUTHENTICATED);
    return toPublicUser(updated);
  }

  async changePassword(userId: number, input: ChangePasswordInput): Promise<void> {
    const user = await this.repo.findUserById(this.repo.executor, userId);
    if (!user) throw new AppError(ErrorCode.UNAUTHENTICATED);

    const valid = await argon2.verify(user.passwordHash, input.currentPassword);
    if (!valid) {
      throw new AppError(ErrorCode.INVALID_CREDENTIALS, {
        message: 'كلمة المرور الحالية غير صحيحة',
      });
    }

    const passwordHash = await argon2.hash(input.newPassword);
    await this.repo.updateUser(this.repo.executor, userId, {
      passwordHash,
      updatedAt: new Date(),
    });
    await this.audit.record(undefined, {
      actorUserId: userId,
      action: 'AUTH_PASSWORD_CHANGED',
      targetType: 'user',
      targetId: String(userId),
    });
  }

  /** Revoke every live refresh token of a user (password reset, suspension). */
  async revokeAllForUser(userId: number): Promise<void> {
    await this.repo.revokeAllForUser(this.repo.executor, userId);
    await this.audit.record(undefined, {
      actorUserId: userId,
      action: 'AUTH_TOKENS_REVOKED',
      targetType: 'user',
      targetId: String(userId),
    });
  }

  async issue(user: AuthUserRow, familyId: string, persistent: boolean): Promise<IssuedTokens> {
    const { token, hash } = newRefreshToken();
    await this.repo.insertRefreshToken(this.repo.executor, {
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

  async sessionFor(user: AuthUserRow): Promise<SessionInfo> {
    const subscription =
      user.role === UserRole.ADVISER ? await this.subscriptions.statusOf(user.id) : null;
    return {
      user: toPublicUser(user),
      currentYearId: await this.years.currentYearId(),
      subscription,
    };
  }
}
