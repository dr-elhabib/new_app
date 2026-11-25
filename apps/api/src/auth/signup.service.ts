import { Injectable } from '@nestjs/common';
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
import { randomUUID } from 'node:crypto';
import { AuditService } from '../common/audit.service';
import { UnitOfWork } from '../db/unit-of-work';
import { MailService } from '../mail/mail.service';
import { signupReceivedMail } from '../mail/templates.ar';
import { AuthRepository } from './auth.repository';
import { AuthService, type IssuedTokens } from './auth.service';

@Injectable()
export class SignupService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: AuthRepository,
    private readonly auth: AuthService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  async signUp(input: SignupInput): Promise<{ session: SessionInfo; tokens: IssuedTokens }> {
    const existing = await this.repo.findUserByEmail(this.repo.executor, input.email);
    if (existing) throw new AppError(ErrorCode.EMAIL_TAKEN);

    const est = await this.repo.findEstablishmentById(this.repo.executor, input.establishmentId);
    if (!est || est.schoolType !== input.schoolType) {
      throw new AppError(ErrorCode.VALIDATION, {
        field: 'schoolType',
        message: 'schoolType does not match establishment',
      });
    }

    const passwordHash = await argon2.hash(input.password);
    const newUser = await this.uow.execute(async (tx) => {
      const inserted = await this.repo.insertUser(tx, {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash,
        role: UserRole.ADVISER,
        status: AccountStatus.PENDING,
        schoolType: input.schoolType,
        establishmentId: input.establishmentId,
      });
      if (!inserted) throw new AppError(ErrorCode.UNKNOWN);
      await this.audit.record(tx, {
        actorUserId: inserted.id,
        action: 'SIGNUP_REGISTERED',
        targetType: 'user',
        targetId: String(inserted.id),
      });
      return inserted;
    });

    await this.mail.send(signupReceivedMail(input.email, input.fullName));

    const tokens = await this.auth.issue(newUser, randomUUID(), false);
    const session = await this.auth.sessionFor(newUser);
    return { session, tokens };
  }

  async attachAttestation(principal: { userId: number }, fileId: number): Promise<void> {
    const file = await this.repo.findOwnedAttestationFile(
      this.repo.executor,
      fileId,
      principal.userId,
    );
    if (!file) throw new AppError(ErrorCode.NOT_FOUND);

    await this.uow.execute(async (tx) => {
      await this.repo.updateUser(tx, principal.userId, {
        attestationFileId: fileId,
        status: AccountStatus.PENDING,
        rejectionReason: null,
      });
      await this.audit.record(tx, {
        actorUserId: principal.userId,
        action: 'ATTESTATION_ATTACHED',
        targetType: 'file',
        targetId: String(fileId),
      });
    });
  }

  async status(userId: number): Promise<AccountStatusView> {
    const user = await this.repo.findUserById(this.repo.executor, userId);
    if (!user) throw new AppError(ErrorCode.UNAUTHENTICATED);

    const est = user.establishmentId
      ? await this.repo.findEstablishmentById(this.repo.executor, user.establishmentId)
      : null;

    return {
      status: user.status,
      rejectionReason: user.rejectionReason,
      establishmentName: est?.name ?? '',
      hasAttestation: user.attestationFileId !== null,
    };
  }
}
