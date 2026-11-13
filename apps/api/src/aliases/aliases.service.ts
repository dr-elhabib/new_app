import { Inject, Injectable } from '@nestjs/common';
import { AppError, ErrorCode, normalizeArabic } from '@oriachad/shared';
import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { labelAliases } from '../db/schema/index';

export interface CreateAliasInput {
  kind: string;
  raw: string;
  canonical: string;
}

@Injectable()
export class AliasesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Resolve a raw label against the adviser's own aliases first, then global aliases.
   */
  async resolve(
    adviserId: number,
    kind: string,
    raw: string,
    db: Database = this.db,
  ): Promise<string | null> {
    const norm = normalizeArabic(raw);
    const rows = await db
      .select()
      .from(labelAliases)
      .where(
        and(
          eq(labelAliases.kind, kind),
          eq(labelAliases.rawNormalized, norm),
          or(eq(labelAliases.adviserId, adviserId), isNull(labelAliases.adviserId)),
        ),
      );

    const personal = rows.find((r) => r.adviserId === adviserId);
    if (personal) return personal.canonical;

    const global = rows.find((r) => r.adviserId === null);
    if (global) return global.canonical;

    return null;
  }

  /**
   * Resolve multiple raw labels in a single query.
   * Adviser-specific aliases take precedence over global ones.
   */
  async resolveMany(
    adviserId: number,
    kind: string,
    raws: string[],
    db: Database = this.db,
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (raws.length === 0) return result;

    const normMap = new Map<string, string[]>();
    for (const raw of raws) {
      const norm = normalizeArabic(raw);
      const list = normMap.get(norm) ?? [];
      list.push(raw);
      normMap.set(norm, list);
    }

    const uniqueNorms = Array.from(normMap.keys());
    const rows = await db
      .select()
      .from(labelAliases)
      .where(
        and(
          eq(labelAliases.kind, kind),
          inArray(labelAliases.rawNormalized, uniqueNorms),
          or(eq(labelAliases.adviserId, adviserId), isNull(labelAliases.adviserId)),
        ),
      );

    // Group rows by rawNormalized
    const byNorm = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = byNorm.get(row.rawNormalized) ?? [];
      list.push(row);
      byNorm.set(row.rawNormalized, list);
    }

    for (const [norm, rawList] of normMap.entries()) {
      const candidates = byNorm.get(norm) ?? [];
      const personal = candidates.find((c) => c.adviserId === adviserId);
      const chosen = personal ?? candidates.find((c) => c.adviserId === null);
      if (chosen) {
        for (const raw of rawList) {
          result.set(raw, chosen.canonical);
        }
      }
    }

    return result;
  }

  async create(adviserId: number | null, input: CreateAliasInput) {
    const rawNormalized = normalizeArabic(input.raw);

    try {
      const [row] = await this.db
        .insert(labelAliases)
        .values({
          kind: input.kind,
          rawNormalized,
          canonical: input.canonical.trim(),
          adviserId,
        })
        .returning();

      if (!row) throw new Error('Alias insert failed');
      return row;
    } catch (err: unknown) {
      const errorObj = err as { code?: string; message?: string } | null;
      if (
        errorObj?.code === '23505' ||
        errorObj?.message?.includes('label_aliases_unique') ||
        errorObj?.message?.includes('unique')
      ) {
        throw new AppError(ErrorCode.CONFLICT);
      }
      throw err;
    }
  }

  async list(adviserId: number, kind?: string) {
    const conditions = [or(eq(labelAliases.adviserId, adviserId), isNull(labelAliases.adviserId))];
    if (kind) {
      conditions.push(eq(labelAliases.kind, kind));
    }

    return this.db
      .select()
      .from(labelAliases)
      .where(and(...conditions))
      .orderBy(desc(labelAliases.createdAt));
  }

  async listAdmin(kind?: string) {
    const conditions = [];
    if (kind) {
      conditions.push(eq(labelAliases.kind, kind));
    }
    return this.db
      .select()
      .from(labelAliases)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(labelAliases.createdAt));
  }

  async delete(adviserId: number, id: number): Promise<void> {
    const [target] = await this.db
      .select()
      .from(labelAliases)
      .where(eq(labelAliases.id, id))
      .limit(1);

    if (!target || target.adviserId !== adviserId) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.db.delete(labelAliases).where(eq(labelAliases.id, id));
  }

  /**
   * Promote an adviser's alias to global (adviserId = null).
   * Idempotent: updates existing global canonical or inserts if absent.
   */
  async promote(id: number): Promise<void> {
    const [source] = await this.db
      .select()
      .from(labelAliases)
      .where(eq(labelAliases.id, id))
      .limit(1);

    if (!source) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    // Check if global already exists
    const [existingGlobal] = await this.db
      .select()
      .from(labelAliases)
      .where(
        and(
          eq(labelAliases.kind, source.kind),
          eq(labelAliases.rawNormalized, source.rawNormalized),
          isNull(labelAliases.adviserId),
        ),
      )
      .limit(1);

    if (existingGlobal) {
      await this.db
        .update(labelAliases)
        .set({ canonical: source.canonical })
        .where(eq(labelAliases.id, existingGlobal.id));
    } else {
      await this.db.insert(labelAliases).values({
        kind: source.kind,
        rawNormalized: source.rawNormalized,
        canonical: source.canonical,
        adviserId: null,
      });
    }
  }
}
