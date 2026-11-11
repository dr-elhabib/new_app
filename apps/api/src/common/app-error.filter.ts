import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { AppError, type ApiErrorBody, ErrorCode } from '@oriachad/shared';
import type { Response } from 'express';
import { ZodError } from 'zod';

/**
 * Turns every thrown error into a consistent {@link ApiErrorBody} with a stable
 * code. The web app owns the Arabic wording, so we never send raw messages.
 */
@Catch()
export class AppErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('AppErrorFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof AppError) {
      res.status(exception.status).json(exception.toBody());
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
      const status = exception.getStatus();
      const code = status === 401 ? ErrorCode.UNAUTHENTICATED : mapStatus(status);
      res.status(status).json({ code } satisfies ApiErrorBody);
      return;
    }

    this.logger.error('Unhandled error', exception instanceof Error ? exception.stack : exception);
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
