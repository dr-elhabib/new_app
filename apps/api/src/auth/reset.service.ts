import { Inject, Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type PasswordResetInput } from '@oriachad/shared';
import argon2 from 'argon2';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { randomInt, timingSafeEqual } from 'node:crypto';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { authCodes, users } from '../db/schema/index';
import type { MailService } from '../mail/mail.service';
import { passwordResetMail, RESET_CODE_TTL_MINUTES } from '../mail/templates.ar';
import type { AuthService } from './auth.service';
import { sha256Hex } from './tokens';

const PURPOSE = 'PASSWORD_RESET';
export const RESET_MAX_ATTEMPTS = 5;
export const RESET_RESEND_SECONDS = 60;

@Injectable()
export class ResetService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly mail: MailService,
    private readonly auth: AuthService,
  ) {}

  /** Always succeeds silently, so the endpoint never reveals which emails exist. */
  async request(email: string): Promise<void> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) return;

    const now = new Date();
    const [latest] = await this.latestCode(user.id);
    if (latest && now.getTime() - latest.createdAt.getTime() < RESET_RESEND_SECONDS * 1000) return;

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.db.transaction(async (tx) => {
      await tx
        .update(authCodes)
        .set({ consumedAt: now })
        .where(
          and(
            eq(authCodes.userId, user.id),
            eq(authCodes.purpose, PURPOSE),
            isNull(authCodes.consumedAt),
          ),
        );
      await tx.insert(authCodes).values({
        userId: user.id,
        purpose: PURPOSE,
        codeHash: sha256Hex(code),
        expiresAt: new Date(now.getTime() + RESET_CODE_TTL_MINUTES * 60_000),
        createdAt: now,
      });
    });
    await this.mail.send(passwordResetMail(user.email, code));
  }

  async confirm(input: PasswordResetInput): Promise<void> {
    const [user] = await this.db.select().from(users).where(eq(users.email, input.email)).limit(1);
    if (!user) throw new AppError(ErrorCode.CODE_INVALID);
    const [code] = await this.latestCode(user.id, true);
    if (!code) throw new AppError(ErrorCode.CODE_INVALID);
    if (code.attempts >= RESET_MAX_ATTEMPTS) throw new AppError(ErrorCode.CODE_TOO_MANY_ATTEMPTS);
    if (code.expiresAt <= new Date()) throw new AppError(ErrorCode.CODE_EXPIRED);

    const given = Buffer.from(sha256Hex(input.code), 'hex');
    const stored = Buffer.from(code.codeHash, 'hex');
    if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
      await this.db
        .update(authCodes)
        .set({ attempts: code.attempts + 1 })
        .where(eq(authCodes.id, code.id));
      throw new AppError(ErrorCode.CODE_INVALID);
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: await argon2.hash(input.password) })
        .where(eq(users.id, user.id));
      await tx.update(authCodes).set({ consumedAt: new Date() }).where(eq(authCodes.id, code.id));
    });
    await this.auth.revokeAllForUser(user.id);
  }

  private latestCode(userId: number, unconsumedOnly = false) {
    const conditions = [eq(authCodes.userId, userId), eq(authCodes.purpose, PURPOSE)];
    if (unconsumedOnly) conditions.push(isNull(authCodes.consumedAt));
    return this.db
      .select()
      .from(authCodes)
      .where(and(...conditions))
      .orderBy(desc(authCodes.createdAt), desc(authCodes.id))
      .limit(1);
  }
}
