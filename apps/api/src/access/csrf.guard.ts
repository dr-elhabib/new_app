import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { AppError, ErrorCode } from '@oriachad/shared';
import type { Request } from 'express';

export const CSRF_HEADER = 'x-oriachad';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Cookies are sent automatically by the browser, so every state-changing request
 * must also carry a custom header that a cross-site form cannot add.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method)) return true;
    if (req.headers[CSRF_HEADER] === '1') return true;
    throw new AppError(ErrorCode.FORBIDDEN, { details: { reason: 'csrf' } });
  }
}
