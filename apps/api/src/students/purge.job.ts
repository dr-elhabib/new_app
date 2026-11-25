import { Injectable, OnModuleInit } from '@nestjs/common';
import { todayInAlgiers } from '@oriachad/shared';
import { UnitOfWork } from '../db/unit-of-work';
import { JobsService } from '../jobs/jobs.service';
import { PurgeRepository } from './purge.repository';

const QUEUE = 'students.purge';

type Year = { startsOn: string; endsOn: string };

/**
 * The end date after which a student who left on `leftOn` is purged: the end of
 * the school year after the one they left in. A summer-gap departure belongs to
 * the year that just ended. Null while that next year is not published yet.
 */
export function purgeAfter(leftOn: string, years: Year[]): string | null {
  const sorted = [...years].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  let index = -1;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i]!.startsOn <= leftOn) index = i;
  }
  if (index === -1) return null;
  return sorted[index + 1]?.endsOn ?? null;
}

/** Decision 0.6: sensitive data is cleared one school year after the student leaves. */
@Injectable()
export class PurgeJob implements OnModuleInit {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: PurgeRepository,
    private readonly jobs: JobsService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.jobs.register(QUEUE, async () => {
      await this.runOnce();
    });
    await this.jobs.schedule(QUEUE, '0 3 * * *');
  }

  async runOnce(today = todayInAlgiers()): Promise<{ students: number; interviews: number }> {
    const [years, candidates] = await Promise.all([
      this.repo.listPublishedYears(this.repo.executor),
      this.repo.listPurgeCandidates(this.repo.executor),
    ]);

    const due = new Map<number, number[]>();
    for (const c of candidates) {
      const after = purgeAfter(c.leftOn!, years);
      if (after !== null && today > after) {
        due.set(c.adviserId, [...(due.get(c.adviserId) ?? []), c.id]);
      }
    }

    const total = { students: 0, interviews: 0 };
    for (const [adviserId, ids] of due) {
      await this.uow.execute(async (tx) => {
        const clearedCount = await this.repo.clearSensitiveStudentData(tx, ids);
        // Counts only: no names or ids of students in the audit trail.
        await this.repo.recordAudit(tx, {
          actorUserId: null,
          action: 'SENSITIVE_DATA_PURGED',
          targetType: 'ADVISER',
          targetId: String(adviserId),
          meta: JSON.stringify({ students: ids.length, interviews: clearedCount }),
        });
        total.students += ids.length;
        total.interviews += clearedCount;
      });
    }
    return total;
  }
}
