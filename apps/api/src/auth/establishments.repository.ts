import { Inject, Injectable } from '@nestjs/common';
import { type SchoolType } from '@oriachad/shared';
import { and, eq } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { establishments } from '../db/schema/index';

export interface EstablishmentRow {
  id: number;
  name: string;
  schoolType: SchoolType;
}

@Injectable()
export class EstablishmentsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findDistinctWilayas(executor: Executor = this.db): Promise<string[]> {
    const rows = await executor.selectDistinct({ wilaya: establishments.wilaya }).from(establishments);
    return rows
      .map((r) => r.wilaya)
      .filter((w): w is string => typeof w === 'string' && w.length > 0)
      .sort((a, b) => a.localeCompare(b, 'ar'));
  }

  async findDistinctCommunes(wilaya: string, executor: Executor = this.db): Promise<string[]> {
    const rows = await executor
      .selectDistinct({ commune: establishments.commune })
      .from(establishments)
      .where(eq(establishments.wilaya, wilaya));
    return rows
      .map((r) => r.commune)
      .filter((c): c is string => typeof c === 'string' && c.length > 0)
      .sort((a, b) => a.localeCompare(b, 'ar'));
  }

  async findFiltered(
    filters: { wilaya?: string; commune?: string; schoolType?: SchoolType },
    executor: Executor = this.db,
  ): Promise<EstablishmentRow[]> {
    const conditions = [];
    if (filters.wilaya) conditions.push(eq(establishments.wilaya, filters.wilaya));
    if (filters.commune) conditions.push(eq(establishments.commune, filters.commune));
    if (filters.schoolType) conditions.push(eq(establishments.schoolType, filters.schoolType));

    const rows = await executor
      .select({
        id: establishments.id,
        name: establishments.name,
        schoolType: establishments.schoolType,
      })
      .from(establishments)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }
}
