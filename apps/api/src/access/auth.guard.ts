import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  AccountStatus,
  AppError,
  type AuthPrincipal,
  ErrorCode,
  SubscriptionState,
  UserRole,
} from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import type { Request } from 'express';
import { ACCESS_COOKIE } from '../auth/cookies';
import { verifyAccessToken } from '../auth/tokens';
import { loadEnv } from '../config/env';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { users } from '../db/schema/index';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import {
  type AccessRequest,
  ALLOW_INACTIVE_KEY,
  ALLOW_PREVIOUS_YEAR_KEY,
  ALLOW_WHEN_EXPIRED_KEY,
  PUBLIC_KEY,
  ROLES_KEY,
  SCOPED_KEY,
} from './decorators';
import { SchoolYearService } from './school-year.service';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Default deny. Loads the user on every request, so a suspension takes effect at
 * once, then applies role, status and adviser+year scope rules.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly env = loadEnv();

  constructor(
    private readonly reflector: Reflector,
    @Inject(DB) private readonly db: Database,
    private readonly years: SchoolYearService,
    private readonly subscriptions: SubscriptionsService,
  ) {}


  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true;

    const req = context.switchToHttp().getRequest<Request & AccessRequest>();
    const token: unknown = (req.cookies as Record<string, unknown> | undefined)?.[ACCESS_COOKIE];
    if (typeof token !== 'string' || token === '') throw new AppError(ErrorCode.UNAUTHENTICATED);
    const { userId } = await verifyAccessToken(token, this.env);

    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw new AppError(ErrorCode.UNAUTHENTICATED);
    if (user.status === AccountStatus.SUSPENDED) throw new AppError(ErrorCode.ACCOUNT_NOT_ACTIVE);

    const principal: AuthPrincipal = {
      userId: user.id,
      role: user.role,
      adviserId: user.role === UserRole.ADVISER ? user.id : null,
      schoolType: user.schoolType,
      status: user.status,
      yearId: null,
      canEditPastYears: user.canEditPastYears ?? false,
    };
    req.principal = principal;

    const allowInactive = this.reflector.getAllAndOverride<boolean>(ALLOW_INACTIVE_KEY, targets);
    if (user.status !== AccountStatus.ACTIVE && !allowInactive) {
      throw new AppError(ErrorCode.ACCOUNT_NOT_ACTIVE);
    }

    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, targets);
    if (!roles || !roles.includes(user.role)) throw new AppError(ErrorCode.FORBIDDEN);

    if (this.reflector.getAllAndOverride<boolean>(SCOPED_KEY, targets)) {
      const header = req.headers['x-school-year'];
      const { yearId, readOnly } = await this.years.resolveRequestedYear(
        typeof header === 'string' ? header : undefined,
      );
      const prevYearId = await this.years.previousYearId();
      const isPreviousYear = prevYearId !== null && yearId === prevYearId;
      const allowPreviousYear = this.reflector.getAllAndOverride<boolean>(
        ALLOW_PREVIOUS_YEAR_KEY,
        targets,
      );

      const effectiveReadOnly = user.canEditPastYears ? false : readOnly;

      if (effectiveReadOnly && !READ_METHODS.has(req.method)) {
        if (!allowPreviousYear || !isPreviousYear) {
          throw new AppError(ErrorCode.YEAR_READ_ONLY);
        }
      }
      principal.yearId = yearId;
      req.scope = {
        adviserId: user.id,
        yearId,
        readOnly: effectiveReadOnly,
        ...(isPreviousYear ? { isPreviousYear: true } : {}),
      };


      if (principal.role === UserRole.ADVISER && !READ_METHODS.has(req.method)) {
        const allowWhenExpired = this.reflector.getAllAndOverride<boolean>(
          ALLOW_WHEN_EXPIRED_KEY,
          targets,
        );
        if (!allowWhenExpired) {
          const sub = await this.subscriptions.statusOf(user.id);
          if (sub?.state === SubscriptionState.EXPIRED) {
            throw new AppError(ErrorCode.SUBSCRIPTION_EXPIRED);
          }
        }
      }
    }
    return true;

  }
}
