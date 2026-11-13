import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { todayInAlgiers } from '@oriachad/shared';
import { and, asc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, interviews, schoolYears, students } from '../db/schema/index';
import { JobsService } from '../jobs/jobs.service';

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
    @Inject(DB) private readonly db: Database,
    private readonly jobs: JobsService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.jobs.register(QUEUE, async () => {
      await this.runOnce();
    });
    await this.jobs.schedule(QUEUE, '0 3 * * *');
  }

  async runOnce(today = todayInAlgiers()): Promise<{ students: number; interviews: number }> {
    const years = await this.db
      .select({ startsOn: schoolYears.startsOn, endsOn: schoolYears.endsOn })
      .from(schoolYears)
      .where(eq(schoolYears.published, true))
      .orderBy(asc(schoolYears.startsOn));

    const candidates = await this.db
      .select({ id: students.id, adviserId: students.adviserId, leftOn: students.leftOn })
      .from(students)
      .where(and(isNotNull(students.leftOn), isNull(students.sensitivePurgedAt)));

    const due = new Map<number, number[]>();
    for (const c of candidates) {
      const after = purgeAfter(c.leftOn!, years);
      if (after !== null && today > after) {
        due.set(c.adviserId, [...(due.get(c.adviserId) ?? []), c.id]);
      }
    }

    const total = { students: 0, interviews: 0 };
    for (const [adviserId, ids] of due) {
      await this.db.transaction(async (tx) => {
        await tx
          .update(students)
          .set({ specialNeeds: null, healthNotes: null, isOrphan: null, sensitivePurgedAt: new Date() })
          .where(inArray(students.id, ids));
        const cleared = await tx
          .update(interviews)
          .set({ confidentialNotes: null })
          .where(and(inArray(interviews.studentId, ids), isNotNull(interviews.confidentialNotes)))
          .returning();
        // Counts only: no names or ids of students in the audit trail.
        await tx.insert(auditLog).values({
          actorUserId: null,
          action: 'SENSITIVE_DATA_PURGED',
          targetType: 'ADVISER',
          targetId: String(adviserId),
          meta: JSON.stringify({ students: ids.length, interviews: cleared.length }),
        });
        total.students += ids.length;
        total.interviews += cleared.length;
      });
    }
    return total;
  }
}
