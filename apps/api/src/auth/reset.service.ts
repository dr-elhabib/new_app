import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type PasswordResetInput } from '@oriachad/shared';
import argon2 from 'argon2';
import { randomInt, timingSafeEqual } from 'node:crypto';
import { AuditService } from '../common/audit.service';
import { UnitOfWork } from '../db/unit-of-work';
import { MailService } from '../mail/mail.service';
import { passwordResetMail, RESET_CODE_TTL_MINUTES } from '../mail/templates.ar';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { sha256Hex } from './tokens';

const PURPOSE = 'PASSWORD_RESET';
export const RESET_MAX_ATTEMPTS = 5;
export const RESET_RESEND_SECONDS = 60;

@Injectable()
export class ResetService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: AuthRepository,
    private readonly mail: MailService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  /** Always succeeds silently, so the endpoint never reveals which emails exist. */
  async request(email: string): Promise<void> {
    const user = await this.repo.findUserByEmail(this.repo.executor, email);
    if (!user) return;

    const now = new Date();
    const latest = await this.repo.findLatestAuthCode(this.repo.executor, user.id, PURPOSE);
    if (latest && now.getTime() - latest.createdAt.getTime() < RESET_RESEND_SECONDS * 1000) return;

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.uow.execute(async (tx) => {
      await this.repo.consumePendingAuthCodes(tx, user.id, PURPOSE, now);
      await this.repo.insertAuthCode(tx, {
        userId: user.id,
        purpose: PURPOSE,
        codeHash: sha256Hex(code),
        expiresAt: new Date(now.getTime() + RESET_CODE_TTL_MINUTES * 60_000),
        createdAt: now,
      });
      await this.audit.record(tx, {
        actorUserId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        targetType: 'user',
        targetId: String(user.id),
      });
    });
    await this.mail.send(passwordResetMail(user.email, code));
  }

  async confirm(input: PasswordResetInput): Promise<void> {
    const user = await this.repo.findUserByEmail(this.repo.executor, input.email);
    if (!user) throw new AppError(ErrorCode.CODE_INVALID);
    const code = await this.repo.findLatestAuthCode(this.repo.executor, user.id, PURPOSE, true);
    if (!code) throw new AppError(ErrorCode.CODE_INVALID);
    if (code.attempts >= RESET_MAX_ATTEMPTS) throw new AppError(ErrorCode.CODE_TOO_MANY_ATTEMPTS);
    if (code.expiresAt <= new Date()) throw new AppError(ErrorCode.CODE_EXPIRED);

    const given = Buffer.from(sha256Hex(input.code), 'hex');
    const stored = Buffer.from(code.codeHash, 'hex');
    if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
      await this.repo.updateAuthCode(this.repo.executor, code.id, { attempts: code.attempts + 1 });
      await this.audit.record(undefined, {
        actorUserId: user.id,
        action: 'PASSWORD_RESET_CODE_INVALID',
        targetType: 'user',
        targetId: String(user.id),
      });
      throw new AppError(ErrorCode.CODE_INVALID);
    }

    const passwordHash = await argon2.hash(input.password);
    await this.uow.execute(async (tx) => {
      await this.repo.updateUser(tx, user.id, { passwordHash });
      await this.repo.updateAuthCode(tx, code.id, { consumedAt: new Date() });
      await this.audit.record(tx, {
        actorUserId: user.id,
        action: 'PASSWORD_RESET_COMPLETED',
        targetType: 'user',
        targetId: String(user.id),
      });
    });
    await this.auth.revokeAllForUser(user.id);
  }
}
