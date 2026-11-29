import { Inject, Injectable } from '@nestjs/common';
import { type HelpArticleView } from '@oriachad/shared';
import { and, asc, desc, eq, ilike, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { helpArticles } from '../db/schema/index';

export type HelpArticleRow = typeof helpArticles.$inferSelect;

export function toHelpArticleView(r: HelpArticleRow): HelpArticleView {
  return {
    id: r.id,
    slug: r.slug,
    category: r.category,
    titleAr: r.titleAr,
    keywords: r.keywords,
    screenKey: r.screenKey,
    bodyMd: r.bodyMd,
    supportUrl: r.supportUrl ?? null,
    updatedAt: r.updatedAt.toISOString(),
  };
}

@Injectable()
export class HelpRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findByScreenKey(
    executor: Executor = this.db,
    screenKey: string,
  ): Promise<HelpArticleRow | null> {
    const [row] = await executor
      .select()
      .from(helpArticles)
      .where(eq(helpArticles.screenKey, screenKey));
    return row ?? null;
  }

  async findById(executor: Executor = this.db, id: number): Promise<HelpArticleRow | null> {
    const [row] = await executor.select().from(helpArticles).where(eq(helpArticles.id, id));
    return row ?? null;
  }

  listAll(executor: Executor = this.db, category?: string): Promise<HelpArticleRow[]> {
    const query = category
      ? executor
          .select()
          .from(helpArticles)
          .where(eq(helpArticles.category, category as never))
          .orderBy(asc(helpArticles.category), asc(helpArticles.id))
      : executor
          .select()
          .from(helpArticles)
          .orderBy(asc(helpArticles.category), asc(helpArticles.id));
    return query;
  }

  adminList(
    executor: Executor = this.db,
    q?: string,
    type?: string,
    sortBy?: string,
    sortOrder?: 'asc' | 'desc',
  ): Promise<HelpArticleRow[]> {
    const conditions = [];
    if (type === 'SCREEN') conditions.push(isNotNull(helpArticles.screenKey));
    else if (type === 'GENERAL') conditions.push(isNull(helpArticles.screenKey));
    if (q?.trim()) {
      const needle = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(helpArticles.titleAr, needle),
          ilike(helpArticles.screenKey, needle),
          ilike(helpArticles.slug, needle),
        )!,
      );
    }

    const sortOrderFn = sortOrder === 'desc' ? desc : asc;
    let orderClause = [asc(helpArticles.category), asc(helpArticles.id)];
    if (sortBy === 'titleAr') orderClause = [sortOrderFn(helpArticles.titleAr)];
    else if (sortBy === 'category') orderClause = [sortOrderFn(helpArticles.category)];
    else if (sortBy === 'screenKey') orderClause = [sortOrderFn(helpArticles.screenKey)];
    else if (sortBy === 'id') orderClause = [sortOrderFn(helpArticles.id)];

    const baseQuery = executor.select().from(helpArticles);
    return conditions.length > 0
      ? baseQuery.where(and(...conditions)).orderBy(...orderClause)
      : baseQuery.orderBy(...orderClause);
  }

  async insert(
    executor: Executor = this.db,
    values: typeof helpArticles.$inferInsert,
  ): Promise<HelpArticleRow> {
    const [row] = await executor.insert(helpArticles).values(values).returning();
    return row!;
  }

  async update(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof helpArticles.$inferInsert>,
  ): Promise<HelpArticleRow> {
    const [row] = await executor
      .update(helpArticles)
      .set({ ...values, updatedAt: sql`now()` })
      .where(eq(helpArticles.id, id))
      .returning();
    return row!;
  }

  async remove(executor: Executor = this.db, id: number): Promise<void> {
    await executor.delete(helpArticles).where(eq(helpArticles.id, id));
  }
}
