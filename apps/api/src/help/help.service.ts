import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import {
  type AboutInfo,
  AppError,
  type ChangelogEntry,
  ErrorCode,
  type HelpArticleInput,
  type HelpArticleView,
  normalizeArabic,
} from '@oriachad/shared';
import { and, asc, desc, eq, ilike, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { helpArticles } from '../db/schema/index';

type Row = typeof helpArticles.$inferSelect;

const view = (r: Row): HelpArticleView => ({
  id: r.id,
  screenKey: r.screenKey,
  slug: r.slug,
  titleAr: r.titleAr,
  bodyMd: r.bodyMd,
  category: r.category,
  keywords: r.keywords,
  updatedAt: r.updatedAt.toISOString(),
});

/**
 * Where the changelog lives: CHANGELOG_PATH, else docs/CHANGELOG.ar.json in the
 * repository (apps/api/{src,dist}/help → four levels up). A missing file means
 * no entries, never an error.
 */
function loadChangelog(): ChangelogEntry[] {
  const path = process.env.CHANGELOG_PATH ?? resolve(__dirname, '../../../../docs/CHANGELOG.ar.json');
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as ChangelogEntry[];
  } catch {
    return [];
  }
}

function loadVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8')) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

@Injectable()
export class HelpService implements OnModuleInit {
  private changelog: ChangelogEntry[] = [];
  private version = '0.0.0';

  constructor(@Inject(DB) private readonly db: Database) {}

  onModuleInit(): void {
    this.changelog = loadChangelog();
    this.version = loadVersion();
  }

  about(): AboutInfo {
    return { version: this.version, builtAt: process.env.BUILD_TIME ?? null, changelog: this.changelog };
  }

  async byScreenKey(screenKey: string): Promise<HelpArticleView> {
    const [row] = await this.db.select().from(helpArticles).where(eq(helpArticles.screenKey, screenKey));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return view(row);
  }

  /** Title, body and keywords, compared after Arabic normalisation (alef, hamza, diacritics). */
  async search(q: string, category?: string): Promise<HelpArticleView[]> {
    const needle = normalizeArabic(q);
    if (!needle) return [];
    let rows = await this.db.select().from(helpArticles).orderBy(asc(helpArticles.category), asc(helpArticles.id));
    if (category) {
      rows = rows.filter((r) => r.category === category);
    }
    const scored = rows
      .map((r) => {
        const title = normalizeArabic(r.titleAr);
        const keywords = normalizeArabic(r.keywords.join(' '));
        const body = normalizeArabic(r.bodyMd);
        const score = (title.includes(needle) ? 3 : 0) + (keywords.includes(needle) ? 2 : 0) + (body.includes(needle) ? 1 : 0);
        return { r, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored.map((x) => view(x.r));
  }

  async list(category?: string): Promise<HelpArticleView[]> {
    const query = category
      ? this.db.select().from(helpArticles).where(eq(helpArticles.category, category as never)).orderBy(asc(helpArticles.category), asc(helpArticles.id))
      : this.db.select().from(helpArticles).orderBy(asc(helpArticles.category), asc(helpArticles.id));
    const rows = await query;
    return rows.map(view);
  }

  async adminList(
    q?: string,
    type?: string,
    sortBy?: string,
    sortOrder?: 'asc' | 'desc',
  ): Promise<HelpArticleView[]> {
    const conditions = [];
    if (type === 'SCREEN') {
      conditions.push(isNotNull(helpArticles.screenKey));
    } else if (type === 'GENERAL') {
      conditions.push(isNull(helpArticles.screenKey));
    }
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
    if (sortBy === 'titleAr') {
      orderClause = [sortOrderFn(helpArticles.titleAr)];
    } else if (sortBy === 'category') {
      orderClause = [sortOrderFn(helpArticles.category)];
    } else if (sortBy === 'screenKey') {
      orderClause = [sortOrderFn(helpArticles.screenKey)];
    } else if (sortBy === 'id') {
      orderClause = [sortOrderFn(helpArticles.id)];
    }

    const baseQuery = this.db.select().from(helpArticles);
    const rows = await (conditions.length > 0
      ? baseQuery.where(and(...conditions)).orderBy(...orderClause)
      : baseQuery.orderBy(...orderClause));

    return rows.map(view);
  }

  async create(input: HelpArticleInput): Promise<HelpArticleView> {
    await this.assertFree(input);
    const [row] = await this.db
      .insert(helpArticles)
      .values({ ...input, screenKey: input.screenKey ?? null })
      .returning();
    return view(row!);
  }

  async update(id: number, input: HelpArticleInput): Promise<HelpArticleView> {
    await this.find(id);
    await this.assertFree(input, id);
    const [row] = await this.db
      .update(helpArticles)
      .set({ ...input, screenKey: input.screenKey ?? null, updatedAt: sql`now()` })
      .where(eq(helpArticles.id, id))
      .returning();
    return view(row!);
  }

  async remove(id: number): Promise<void> {
    await this.find(id);
    await this.db.delete(helpArticles).where(eq(helpArticles.id, id));
  }

  private async find(id: number): Promise<Row> {
    const [row] = await this.db.select().from(helpArticles).where(eq(helpArticles.id, id));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }

  /** slug and screenKey are unique; a clash is a 409, not a database error. */
  private async assertFree(input: HelpArticleInput, selfId?: number): Promise<void> {
    const clash = (await this.db.select().from(helpArticles)).find(
      (r) =>
        r.id !== selfId &&
        (r.slug === input.slug || (input.screenKey != null && r.screenKey === input.screenKey)),
    );
    if (clash) throw new AppError(ErrorCode.CONFLICT);
  }
}
