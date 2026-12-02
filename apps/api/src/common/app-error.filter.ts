import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { AppError, type ApiErrorBody, ErrorCode } from '@oriachad/shared';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { ZodError } from 'zod';
import type { ErrorsService } from '../telemetry/errors.service';
import { isBodyTooLarge } from './render-json-body';

/**
 * Turns every thrown error into a consistent {@link ApiErrorBody} with a stable
 * code. The web app owns the Arabic wording, so we never send raw messages.
 * Records 5xx server errors into error_events.
 */
@Catch()
export class AppErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('AppErrorFilter');

  constructor(private readonly errorsService?: ErrorsService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const requestId =
      (typeof req.headers?.['x-request-id'] === 'string'
        ? req.headers['x-request-id']
        : undefined) || randomUUID();

    res.setHeader('x-request-id', requestId);

    const userId: number | undefined = (req as Request & { principal?: { userId?: number } })
      .principal?.userId;

    if (exception instanceof AppError) {
      if (exception.status >= 500 && this.errorsService) {
        this.errorsService.record({
          source: 'api',
          route: req.originalUrl || req.url,
          method: req.method,
          status: exception.status,
          code: exception.code,
          message: exception.message,
          stack: exception.stack,
          userId,
          requestId,
        });
      }
      res.status(exception.status).json(exception.toBody());
      return;
    }

    // The JSON body parser rejects a body over its limit before any route runs.
    if (isBodyTooLarge(exception)) {
      const body: ApiErrorBody = { code: ErrorCode.VALIDATION, details: { maxBytes: exception.limit } };
      res.status(400).json(body);
      return;
    }

    if (exception instanceof ZodError) {
      const first = exception.issues[0];
      const body: ApiErrorBody = {
        code: ErrorCode.VALIDATION,
        field: first?.path.join('.'),
        details: exception.issues,
      };
      res.status(400).json(body);
      return;
    }

    if (exception instanceof HttpException) {
      // The upload middleware rejects an oversized file itself (413): answer like the service does.
      if (exception.getStatus() === 413) {
        res.status(400).json({ code: ErrorCode.UPLOAD_TOO_LARGE } satisfies ApiErrorBody);
        return;
      }
      const status = exception.getStatus();
      const code = status === 401 ? ErrorCode.UNAUTHENTICATED : mapStatus(status);

      if (status >= 500 && this.errorsService) {
        this.errorsService.record({
          source: 'api',
          route: req.originalUrl || req.url,
          method: req.method,
          status,
          code,
          message: exception.message,
          stack: exception.stack,
          userId,
          requestId,
        });
      }

      res.status(status).json({ code } satisfies ApiErrorBody);
      return;
    }

    this.logger.error('Unhandled error', exception instanceof Error ? exception.stack : exception);

    if (this.errorsService) {
      this.errorsService.record({
        source: 'api',
        route: req.originalUrl || req.url,
        method: req.method,
        status: 500,
        code: ErrorCode.UNKNOWN,
        message: exception instanceof Error ? exception.message : String(exception),
        stack: exception instanceof Error ? exception.stack : undefined,
        userId,
        requestId,
      });
    }

    res.status(500).json({ code: ErrorCode.UNKNOWN } satisfies ApiErrorBody);
  }
}

function mapStatus(status: number): ErrorCode {
  switch (status) {
    case 403:
      return ErrorCode.FORBIDDEN;
    case 404:
      return ErrorCode.NOT_FOUND;
    case 409:
      return ErrorCode.CONFLICT;
    case 429:
      return ErrorCode.RATE_LIMITED;
    default:
      return ErrorCode.UNKNOWN;
  }
}
