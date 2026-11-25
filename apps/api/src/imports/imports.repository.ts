import { Inject, Injectable } from '@nestjs/common';
import { SchoolType } from '@oriachad/shared';
import { and, desc, eq } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { establishments, files, importBatches, users } from '../db/schema/index';

@Injectable()
export class ImportsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async insertBatch(
    executor: Executor,
    values: typeof importBatches.$inferInsert,
  ) {
    const [batch] = await executor.insert(importBatches).values(values).returning();
    return batch ?? null;
  }

  listBatches(executor: Executor = this.db, scope: OwnerScope, kind?: string) {
    const conditions = [
      eq(importBatches.adviserId, scope.adviserId),
      eq(importBatches.schoolYearId, scope.yearId),
    ];
    if (kind) conditions.push(eq(importBatches.kind, kind));
    return executor
      .select()
      .from(importBatches)
      .where(and(...conditions))
      .orderBy(desc(importBatches.createdAt));
  }

  async findFileById(executor: Executor = this.db, fileId: number) {
    const [file] = await executor.select().from(files).where(eq(files.id, fileId)).limit(1);
    return file ?? null;
  }

  async findExpectedSchoolTypeForAdviser(
    executor: Executor = this.db,
    adviserId: number,
  ): Promise<SchoolType | null> {
    const [user] = await executor
      .select({ schoolType: users.schoolType, establishmentId: users.establishmentId })
      .from(users)
      .where(eq(users.id, adviserId))
      .limit(1);

    if (user?.establishmentId) {
      const [est] = await executor
        .select({ schoolType: establishments.schoolType })
        .from(establishments)
        .where(eq(establishments.id, user.establishmentId))
        .limit(1);
      if (est?.schoolType) return est.schoolType;
    }
    return user?.schoolType ?? null;
  }
}
