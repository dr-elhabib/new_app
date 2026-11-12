import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
  applyDecorators,
} from '@nestjs/common';
import { type AuthPrincipal, UserRole } from '@oriachad/shared';
import type { OwnerScope } from './scope';

export const PUBLIC_KEY = 'access:public';
export const ROLES_KEY = 'access:roles';
export const SCOPED_KEY = 'access:adviser-scoped';
export const ALLOW_INACTIVE_KEY = 'access:allow-inactive';
export const ALLOW_WHEN_EXPIRED_KEY = 'access:allow-when-expired';
export const ALLOW_PREVIOUS_YEAR_KEY = 'access:allow-previous-year';

/** Every handler must carry exactly one of these three; route-audit.test.ts enforces it. */
export const ACCESS_KEYS = [PUBLIC_KEY, ROLES_KEY, SCOPED_KEY] as const;

/** Reachable without signing in. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/** Signed-in users with one of these roles. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/** Advisers only, limited to their own data in the requested school year. */
export const AdviserScoped = () =>
  applyDecorators(SetMetadata(SCOPED_KEY, true), SetMetadata(ROLES_KEY, [UserRole.ADVISER]));

/** Also reachable by PENDING / REJECTED accounts (status page, attestation upload). */
export const AllowInactive = () => SetMetadata(ALLOW_INACTIVE_KEY, true);

/** Also reachable when adviser's subscription has lapsed / expired. */
export const AllowWhenExpired = () => SetMetadata(ALLOW_WHEN_EXPIRED_KEY, true);

/** Also reachable for writes to the previous school year (historical grade imports). */
export const AllowPreviousYear = () => SetMetadata(ALLOW_PREVIOUS_YEAR_KEY, true);



export interface AccessRequest {
  principal?: AuthPrincipal;
  scope?: OwnerScope;
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<AccessRequest>();
  if (!req.principal) throw new Error('CurrentUser used on a route without an auth check');
  return req.principal;
});

export const Scope = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<AccessRequest>();
  if (!req.scope) throw new Error('Scope used on a route that is not @AdviserScoped');
  return req.scope;
});
