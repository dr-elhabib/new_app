import { Inject, Injectable, Logger } from '@nestjs/common';
import { desc } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { errorEvents } from '../db/schema/index';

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

  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Fire-and-forget error logging.
   * Cuts message to 1,000 characters and stack to 8,000 characters.
   * Never stores headers, cookies, or request bodies.
   */
  record(input: RecordErrorInput): void {
    Promise.resolve()
      .then(async () => {
        const truncatedMessage = input.message ? input.message.slice(0, 1000) : null;
        const truncatedStack = input.stack ? input.stack.slice(0, 8000) : null;

        await this.db.insert(errorEvents).values({
          source: input.source,
          route: input.route?.slice(0, 200),
          method: input.method?.slice(0, 10),
          status: input.status,
          code: input.code?.slice(0, 40),
          message: truncatedMessage,
          stack: truncatedStack,
          userId: input.userId ?? null,
          requestId: input.requestId?.slice(0, 36),
        });
      })
      .catch((err) => {
        this.logger.warn(`Failed to record error event: ${err?.message ?? err}`);
      });
  }

  async list(limit = 50) {
    return this.db
      .select()
      .from(errorEvents)
      .orderBy(desc(errorEvents.at))
      .limit(Math.min(limit, 100));
  }
}
