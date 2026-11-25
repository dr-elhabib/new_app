import { Injectable } from '@nestjs/common';
import {
  AccountStatus,
  AppError,
  ErrorCode,
  type MemberDetailView,
  type MemberRow,
  type MembersFilterInput,
} from '@oriachad/shared';
import { AuthService } from '../auth/auth.service';
import { AppEvents } from '../common/events.service';
import { UnitOfWork } from '../db/unit-of-work';
import { MailService } from '../mail/mail.service';
import { accountActivatedMail, accountRejectedMail } from '../mail/templates.ar';
import { MembersRepository } from './members.repository';

@Injectable()
export class MembersService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: MembersRepository,
    private readonly mail: MailService,
    private readonly events: AppEvents,
    private readonly auth: AuthService,
  ) {}

  async list(filter: MembersFilterInput): Promise<{ items: MemberRow[]; total: number }> {
    return this.repo.list(this.repo.executor, filter);
  }

  async getDetail(targetUserId: number): Promise<MemberDetailView> {
    const detail = await this.repo.findDetailById(this.repo.executor, targetUserId);
    if (!detail) throw new AppError(ErrorCode.NOT_FOUND);
    return detail;
  }

  async activate(actorUserId: number, userIds: number[]): Promise<{ activated: number }> {
    if (userIds.length === 0) return { activated: 0 };

    const activatedUsers = await this.uow.execute(async (tx) => {
      const toActivate = await this.repo.findPendingByIds(tx, userIds);
      if (toActivate.length === 0) return [];

      await this.repo.updateStatusByIds(
        tx,
        toActivate.map((u) => u.id),
        AccountStatus.ACTIVE,
      );
      await this.repo.recordAuditBatch(
        tx,
        toActivate.map((u) => ({
          actorUserId,
          action: 'MEMBER_ACTIVATED',
          targetType: 'user',
          targetId: String(u.id),
        })),
      );

      return toActivate;
    });

    for (const user of activatedUsers) {
      await this.mail.send(accountActivatedMail(user.email));
      await this.events.emitAsync('member.activated', { userId: user.id });
    }

    return { activated: activatedUsers.length };
  }

  async reject(actorUserId: number, targetUserId: number, reason: string): Promise<void> {
    const email = await this.uow.execute(async (tx) => {
      const user = await this.repo.findById(tx, targetUserId);
      if (!user) throw new AppError(ErrorCode.NOT_FOUND);

      await this.repo.updateUser(tx, targetUserId, {
        status: AccountStatus.REJECTED,
        rejectionReason: reason,
      });
      await this.repo.recordAuditBatch(tx, [
        {
          actorUserId,
          action: 'MEMBER_REJECTED',
          targetType: 'user',
          targetId: String(targetUserId),
          meta: reason,
        },
      ]);

      return user.email;
    });

    await this.mail.send(accountRejectedMail(email, reason));
  }

  async suspend(actorUserId: number, targetUserId: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      const user = await this.repo.findById(tx, targetUserId);
      if (!user) throw new AppError(ErrorCode.NOT_FOUND);

      await this.repo.updateUser(tx, targetUserId, { status: AccountStatus.SUSPENDED });
      await this.repo.recordAuditBatch(tx, [
        {
          actorUserId,
          action: 'MEMBER_SUSPENDED',
          targetType: 'user',
          targetId: String(targetUserId),
        },
      ]);
    });

    await this.auth.revokeAllForUser(targetUserId);
  }

  async reinstate(actorUserId: number, targetUserId: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      const user = await this.repo.findById(tx, targetUserId);
      if (!user) throw new AppError(ErrorCode.NOT_FOUND);

      await this.repo.updateUser(tx, targetUserId, { status: AccountStatus.ACTIVE });
      await this.repo.recordAuditBatch(tx, [
        {
          actorUserId,
          action: 'MEMBER_REINSTATED',
          targetType: 'user',
          targetId: String(targetUserId),
        },
      ]);
    });
  }

  async setPastYearEdit(
    actorUserId: number,
    targetUserId: number,
    enabled: boolean,
  ): Promise<{ canEditPastYears: boolean }> {
    await this.uow.execute(async (tx) => {
      const user = await this.repo.findById(tx, targetUserId);
      if (!user) throw new AppError(ErrorCode.NOT_FOUND);

      await this.repo.updateUser(tx, targetUserId, { canEditPastYears: enabled });
      await this.repo.recordAuditBatch(tx, [
        {
          actorUserId,
          action: enabled ? 'MEMBER_PAST_YEAR_EDIT_ENABLED' : 'MEMBER_PAST_YEAR_EDIT_DISABLED',
          targetType: 'user',
          targetId: String(targetUserId),
        },
      ]);
    });

    return { canEditPastYears: enabled };
  }
}
