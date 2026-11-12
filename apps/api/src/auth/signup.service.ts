import { Inject, Injectable } from '@nestjs/common';
import {
  AccountStatus,
  type AccountStatusView,
  AppError,
  ErrorCode,
  type SessionInfo,
  type SignupInput,
  UserRole,
} from '@oriachad/shared';
import argon2 from 'argon2';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { establishments, files, users } from '../db/schema/index';
import { MailService } from '../mail/mail.service';
import { signupReceivedMail } from '../mail/templates.ar';
import { AuthService, type IssuedTokens } from './auth.service';

@Injectable()
export class SignupService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly auth: AuthService,
    private readonly mail: MailService,
  ) {}

  async signUp(input: SignupInput): Promise<{ session: SessionInfo; tokens: IssuedTokens }> {
    const [existing] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);
    if (existing) {
      throw new AppError(ErrorCode.EMAIL_TAKEN);
    }

    const [est] = await this.db
      .select()
      .from(establishments)
      .where(eq(establishments.id, input.establishmentId))
      .limit(1);
    if (!est || est.schoolType !== input.schoolType) {
      throw new AppError(ErrorCode.VALIDATION, {
        field: 'schoolType',
        message: 'schoolType does not match establishment',
      });
    }

    const passwordHash = await argon2.hash(input.password);
    const [newUser] = await this.db
      .insert(users)
      .values({
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash,
        role: UserRole.ADVISER,
        status: AccountStatus.PENDING,
        schoolType: input.schoolType,
        establishmentId: input.establishmentId,
      })
      .returning();

    if (!newUser) throw new Error('user insert failed');

    await this.mail.send(signupReceivedMail(input.email, input.fullName));

    const tokens = await this.auth.issue(newUser, randomUUID(), false);
    const session = await this.auth.sessionFor(newUser);

    return { session, tokens };
  }

  async attachAttestation(principal: { userId: number }, fileId: number): Promise<void> {
    const [file] = await this.db
      .select()
      .from(files)
      .where(
        and(
          eq(files.id, fileId),
          eq(files.ownerUserId, principal.userId),
          eq(files.kind, 'ATTESTATION'),
        ),
      )
      .limit(1);

    if (!file) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.db
      .update(users)
      .set({
        attestationFileId: fileId,
        status: AccountStatus.PENDING,
        rejectionReason: null,
      })
      .where(eq(users.id, principal.userId));
  }

  async status(userId: number): Promise<AccountStatusView> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) {
      throw new AppError(ErrorCode.UNAUTHENTICATED);
    }

    let establishmentName = '';
    if (user.establishmentId) {
      const [est] = await this.db
        .select({ name: establishments.name })
        .from(establishments)
        .where(eq(establishments.id, user.establishmentId))
        .limit(1);
      establishmentName = est?.name ?? '';
    }

    return {
      status: user.status,
      rejectionReason: user.rejectionReason,
      establishmentName,
      hasAttestation: user.attestationFileId !== null,
    };
  }
}
