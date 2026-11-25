import { Injectable, Logger } from '@nestjs/common';
import type { UsageEvent } from '@oriachad/shared';
import { TelemetryRepository, type UsageSummaryRow } from './telemetry.repository';

export type { UsageSummaryRow };

@Injectable()
export class UsageService {
  private readonly logger = new Logger('UsageService');

  constructor(private readonly repo: TelemetryRepository) {}

  /**
   * Fire-and-forget usage event recording. Errors are caught and logged, never failing the caller.
   */
  record(event: UsageEvent, userId?: number, meta?: Record<string, unknown>): void {
    Promise.resolve()
      .then(() => this.repo.insertUsageEvent(this.repo.executor, event, userId, meta))
      .catch((err) => {
        this.logger.warn(`Failed to record usage event ${event}: ${err?.message ?? err}`);
      });
  }

  getDailyUsage(from: string, to: string): Promise<UsageSummaryRow[]> {
    return this.repo.getDailyUsage(
      this.repo.executor,
      new Date(`${from}T00:00:00.000Z`),
      new Date(`${to}T23:59:59.999Z`),
    );
  }
}
