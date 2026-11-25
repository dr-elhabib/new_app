import { Inject, Injectable } from '@nestjs/common';
import { asc, and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, interviews, schoolYears, students } from '../db/schema/index';

@Injectable()
export class PurgeRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  listPublishedYears(executor: Executor = this.db) {
    return executor
      .select({ startsOn: schoolYears.startsOn, endsOn: schoolYears.endsOn })
      .from(schoolYears)
      .where(eq(schoolYears.published, true))
      .orderBy(asc(schoolYears.order));
  }

  listPurgeCandidates(executor: Executor = this.db) {
    return executor
      .select({ id: students.id, adviserId: students.adviserId, leftOn: students.leftOn })
      .from(students)
      .where(and(isNotNull(students.leftOn), isNull(students.sensitivePurgedAt)));
  }

  async clearSensitiveStudentData(executor: Executor, studentIds: number[]): Promise<number> {
    await executor
      .update(students)
      .set({
        specialNeeds: null,
        healthNotes: null,
        isOrphan: null,
        sensitivePurgedAt: new Date(),
      })
      .where(inArray(students.id, studentIds));

    const cleared = await executor
      .update(interviews)
      .set({ confidentialNotes: null })
      .where(and(inArray(interviews.studentId, studentIds), isNotNull(interviews.confidentialNotes)))
      .returning();

    return cleared.length;
  }

  async recordAudit(executor: Executor, entry: typeof auditLog.$inferInsert): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }
}
