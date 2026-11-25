import { Injectable, Logger } from '@nestjs/common';
import { TelemetryRepository } from './telemetry.repository';

export interface RecordErrorInput {
  source: 'api' | 'web';
  route?: string;
  method?: string;
  status?: number;
  code?: string;
  message?: string;
  stack?: string;
  userId?: number;
  requestId?: string;
}

@Injectable()
export class ErrorsService {
  private readonly logger = new Logger('ErrorsService');

  constructor(private readonly repo: TelemetryRepository) {}

  /**
   * Fire-and-forget error logging.
   * Cuts message to 1,000 characters and stack to 8,000 characters.
   * Never stores headers, cookies, or request bodies.
   */
  record(input: RecordErrorInput): void {
    Promise.resolve()
      .then(() =>
        this.repo.insertErrorEvent(this.repo.executor, {
          source: input.source,
          route: input.route?.slice(0, 200),
          method: input.method?.slice(0, 10),
          status: input.status,
          code: input.code?.slice(0, 40),
          message: input.message ? input.message.slice(0, 1000) : null,
          stack: input.stack ? input.stack.slice(0, 8000) : null,
          userId: input.userId ?? null,
          requestId: input.requestId?.slice(0, 36),
        }),
      )
      .catch((err) => {
        this.logger.warn(`Failed to record error event: ${err?.message ?? err}`);
      });
  }

  list(limit = 50) {
    return this.repo.listErrorEvents(this.repo.executor, limit);
  }
}
