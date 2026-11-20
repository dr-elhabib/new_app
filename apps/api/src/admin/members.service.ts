import { Inject, Injectable } from '@nestjs/common';
import {
  AccountStatus,
  AppError,
  ErrorCode,
  type MemberRow,
  type MembersFilterInput,
  UserRole,
} from '@oriachad/shared';
import { and, asc, count, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import { AppEvents } from '../common/events.service';
import { AuthService } from '../auth/auth.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, establishments, users } from '../db/schema/index';
import { MailService } from '../mail/mail.service';
import { accountActivatedMail, accountRejectedMail } from '../mail/templates.ar';

@Injectable()
export class MembersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly mail: MailService,
    private readonly events: AppEvents,
    private readonly auth: AuthService,
  ) {}

  async list(filter: MembersFilterInput): Promise<{ items: MemberRow[]; total: number }> {
    const conditions = [eq(users.role, UserRole.ADVISER)];
    if (filter.status) conditions.push(eq(users.status, filter.status));
    if (filter.wilaya) conditions.push(eq(establishments.wilaya, filter.wilaya));
    if (filter.schoolType) conditions.push(eq(users.schoolType, filter.schoolType));
    if (filter.q?.trim()) {
      const qTerm = `%${filter.q.trim()}%`;
      conditions.push(
        or(
          ilike(users.fullName, qTerm),
          ilike(users.email, qTerm),
          ilike(users.phone, qTerm),
          ilike(establishments.name, qTerm),
          ilike(establishments.wilaya, qTerm),
        )!,
      );
    }

    const whereClause = and(...conditions);

    const [countRow] = await this.db
      .select({ count: count() })
      .from(users)
      .leftJoin(establishments, eq(users.establishmentId, establishments.id))
      .where(whereClause);

    const total = Number(countRow?.count ?? 0);
    const offset = (filter.page - 1) * filter.pageSize;

    const sortOrderFn = filter.sortOrder === 'asc' ? asc : desc;
    let orderClause = [desc(users.createdAt)];
    if (filter.sortBy === 'fullName') {
      orderClause = [sortOrderFn(users.fullName)];
    } else if (filter.sortBy === 'email') {
      orderClause = [sortOrderFn(users.email)];
    } else if (filter.sortBy === 'phone') {
      orderClause = [sortOrderFn(users.phone)];
    } else if (filter.sortBy === 'establishmentName') {
      orderClause = [sortOrderFn(establishments.name)];
    } else if (filter.sortBy === 'wilaya') {
      orderClause = [sortOrderFn(establishments.wilaya)];
    } else if (filter.sortBy === 'status') {
      orderClause = [sortOrderFn(users.status)];
    } else if (filter.sortBy === 'createdAt') {
      orderClause = [sortOrderFn(users.createdAt)];
    } else if (filter.sortBy === 'id') {
      orderClause = [sortOrderFn(users.id)];
    }

    const rows = await this.db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        schoolType: users.schoolType,
        establishmentName: establishments.name,
        wilaya: establishments.wilaya,
        status: users.status,
        createdAt: users.createdAt,
        attestationFileId: users.attestationFileId,
        canEditPastYears: users.canEditPastYears,
      })
      .from(users)
      .leftJoin(establishments, eq(users.establishmentId, establishments.id))
      .where(whereClause)
      .orderBy(...orderClause)
      .limit(filter.pageSize)
      .offset(offset);

    const items: MemberRow[] = rows.map((r) => ({
      id: r.id,
      fullName: r.fullName,
      email: r.email,
      phone: r.phone,
      schoolType: r.schoolType,
      establishmentName: r.establishmentName ?? '',
      wilaya: r.wilaya ?? '',
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      attestationFileId: r.attestationFileId,
      canEditPastYears: r.canEditPastYears ?? false,
    }));

    return { items, total };
  }

  async activate(actorUserId: number, userIds: number[]): Promise<{ activated: number }> {
    if (userIds.length === 0) return { activated: 0 };

    const toActivate = await this.db
      .select()
      .from(users)
      .where(and(inArray(users.id, userIds), eq(users.status, AccountStatus.PENDING)));

    if (toActivate.length === 0) return { activated: 0 };

    const activeIds = toActivate.map((u) => u.id);

    await this.db
      .update(users)
      .set({ status: AccountStatus.ACTIVE })
      .where(inArray(users.id, activeIds));

    for (const user of toActivate) {
      await this.db.insert(auditLog).values({
        actorUserId,
        action: 'MEMBER_ACTIVATED',
        targetType: 'user',
        targetId: String(user.id),
      });

      await this.mail.send(accountActivatedMail(user.email));
      await this.events.emitAsync('member.activated', { userId: user.id });
    }

    return { activated: toActivate.length };
  }

  async reject(actorUserId: number, targetUserId: number, reason: string): Promise<void> {
    const [user] = await this.db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (!user) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(users)
      .set({ status: AccountStatus.REJECTED, rejectionReason: reason })
      .where(eq(users.id, targetUserId));

    await this.db.insert(auditLog).values({
      actorUserId,
      action: 'MEMBER_REJECTED',
      targetType: 'user',
      targetId: String(targetUserId),
      meta: reason,
    });

    await this.mail.send(accountRejectedMail(user.email, reason));
  }

  async suspend(actorUserId: number, targetUserId: number): Promise<void> {
    const [user] = await this.db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (!user) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(users)
      .set({ status: AccountStatus.SUSPENDED })
      .where(eq(users.id, targetUserId));

    await this.auth.revokeAllForUser(targetUserId);

    await this.db.insert(auditLog).values({
      actorUserId,
      action: 'MEMBER_SUSPENDED',
      targetType: 'user',
      targetId: String(targetUserId),
    });
  }

  async reinstate(actorUserId: number, targetUserId: number): Promise<void> {
    const [user] = await this.db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (!user) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(users)
      .set({ status: AccountStatus.ACTIVE })
      .where(eq(users.id, targetUserId));

    await this.db.insert(auditLog).values({
      actorUserId,
      action: 'MEMBER_REINSTATED',
      targetType: 'user',
      targetId: String(targetUserId),
    });
  }

  async setPastYearEdit(
    actorUserId: number,
    targetUserId: number,
    enabled: boolean,
  ): Promise<{ canEditPastYears: boolean }> {
    const [user] = await this.db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (!user) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(users)
      .set({ canEditPastYears: enabled })
      .where(eq(users.id, targetUserId));

    await this.db.insert(auditLog).values({
      actorUserId,
      action: enabled ? 'MEMBER_PAST_YEAR_EDIT_ENABLED' : 'MEMBER_PAST_YEAR_EDIT_DISABLED',
      targetType: 'user',
      targetId: String(targetUserId),
    });

    return { canEditPastYears: enabled };
  }
}
