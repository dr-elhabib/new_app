import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { labelAliases } from '../db/schema/index';

@Injectable()
export class AliasesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  findMatchingAliases(
    executor: Executor = this.db,
    adviserId: number,
    kind: string,
    rawNormalized: string,
  ) {
    return executor
      .select()
      .from(labelAliases)
      .where(
        and(
          eq(labelAliases.kind, kind),
          eq(labelAliases.rawNormalized, rawNormalized),
          or(eq(labelAliases.adviserId, adviserId), isNull(labelAliases.adviserId)),
        ),
      );
  }

  findMatchingAliasesBatch(
    executor: Executor = this.db,
    adviserId: number,
    kind: string,
    uniqueNorms: string[],
  ) {
    if (uniqueNorms.length === 0) return Promise.resolve([]);
    return executor
      .select()
      .from(labelAliases)
      .where(
        and(
          eq(labelAliases.kind, kind),
          inArray(labelAliases.rawNormalized, uniqueNorms),
          or(eq(labelAliases.adviserId, adviserId), isNull(labelAliases.adviserId)),
        ),
      );
  }

  async insert(executor: Executor = this.db, values: typeof labelAliases.$inferInsert) {
    const [row] = await executor.insert(labelAliases).values(values).returning();
    return row ?? null;
  }

  listForAdviser(executor: Executor = this.db, adviserId: number, kind?: string) {
    const conditions = [or(eq(labelAliases.adviserId, adviserId), isNull(labelAliases.adviserId))];
    if (kind) conditions.push(eq(labelAliases.kind, kind));
    return executor
      .select()
      .from(labelAliases)
      .where(and(...conditions))
      .orderBy(desc(labelAliases.createdAt));
  }

  listAdmin(executor: Executor = this.db, kind?: string) {
    const conditions = kind ? [eq(labelAliases.kind, kind)] : [];
    return executor
      .select()
      .from(labelAliases)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(labelAliases.createdAt));
  }

  async findById(executor: Executor = this.db, id: number) {
    const [row] = await executor.select().from(labelAliases).where(eq(labelAliases.id, id)).limit(1);
    return row ?? null;
  }

  async deleteById(executor: Executor = this.db, id: number): Promise<void> {
    await executor.delete(labelAliases).where(eq(labelAliases.id, id));
  }

  async findGlobal(executor: Executor = this.db, kind: string, rawNormalized: string) {
    const [row] = await executor
      .select()
      .from(labelAliases)
      .where(
        and(
          eq(labelAliases.kind, kind),
          eq(labelAliases.rawNormalized, rawNormalized),
          isNull(labelAliases.adviserId),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async updateCanonical(
    executor: Executor = this.db,
    id: number,
    canonical: string,
  ): Promise<void> {
    await executor.update(labelAliases).set({ canonical }).where(eq(labelAliases.id, id));
  }
}
