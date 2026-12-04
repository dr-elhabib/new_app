import { Inject, Injectable } from '@nestjs/common';
import type { SpecialtyView } from '@oriachad/shared';
import { asc, eq, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { specialties, streams } from '../db/schema/index';

interface SpecialtyRow {
  id: number;
  code: string;
  streamCode: string;
  streamNameAr: string;
  nameAr: string;
  nameVariants: string[];
  orderIndex: number;
  retiredAt: Date | null;
}

export interface SpecialtyWriteData {
  streamId: number;
  code: string;
  nameAr: string;
  nameVariants: string[];
  orderIndex: number;
}

function toSpecialtyView(row: SpecialtyRow): SpecialtyView {
  return {
    id: row.id,
    code: row.code,
    streamCode: row.streamCode,
    streamNameAr: row.streamNameAr,
    nameAr: row.nameAr,
    nameVariants: row.nameVariants,
    orderIndex: row.orderIndex,
    retired: row.retiredAt !== null,
  };
}

@Injectable()
export class SpecialtiesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async list(
    executor: Executor = this.db,
    options: { includeRetired: boolean },
  ): Promise<SpecialtyView[]> {
    const rows = await executor
      .select({
        id: specialties.id,
        code: specialties.code,
        streamCode: streams.code,
        streamNameAr: streams.nameAr,
        nameAr: specialties.nameAr,
        nameVariants: specialties.nameVariants,
        orderIndex: specialties.orderIndex,
        retiredAt: specialties.retiredAt,
      })
      .from(specialties)
      .innerJoin(streams, eq(streams.id, specialties.streamId))
      .where(options.includeRetired ? undefined : isNull(specialties.retiredAt))
      .orderBy(asc(specialties.orderIndex), asc(specialties.id));

    return rows.map(toSpecialtyView);
  }

  async findById(executor: Executor = this.db, id: number): Promise<SpecialtyView | null> {
    const [row] = await executor
      .select({
        id: specialties.id,
        code: specialties.code,
        streamCode: streams.code,
        streamNameAr: streams.nameAr,
        nameAr: specialties.nameAr,
        nameVariants: specialties.nameVariants,
        orderIndex: specialties.orderIndex,
        retiredAt: specialties.retiredAt,
      })
      .from(specialties)
      .innerJoin(streams, eq(streams.id, specialties.streamId))
      .where(eq(specialties.id, id))
      .limit(1);

    return row ? toSpecialtyView(row) : null;
  }

  async findByCode(executor: Executor = this.db, code: string): Promise<{ id: number } | null> {
    const [row] = await executor
      .select({ id: specialties.id })
      .from(specialties)
      .where(eq(specialties.code, code))
      .limit(1);

    return row ?? null;
  }

  async findStreamIdByCode(executor: Executor = this.db, streamCode: string): Promise<number | null> {
    const [row] = await executor
      .select({ id: streams.id })
      .from(streams)
      .where(eq(streams.code, streamCode))
      .limit(1);

    return row ? row.id : null;
  }

  async create(executor: Executor = this.db, data: SpecialtyWriteData): Promise<number> {
    const [row] = await executor
      .insert(specialties)
      .values({
        streamId: data.streamId,
        code: data.code,
        nameAr: data.nameAr,
        nameVariants: data.nameVariants,
        orderIndex: data.orderIndex,
      })
      .returning();

    return row!.id;
  }

  async update(executor: Executor = this.db, id: number, data: SpecialtyWriteData): Promise<boolean> {
    const updated = await executor
      .update(specialties)
      .set({
        streamId: data.streamId,
        code: data.code,
        nameAr: data.nameAr,
        nameVariants: data.nameVariants,
        orderIndex: data.orderIndex,
      })
      .where(eq(specialties.id, id))
      .returning();

    return updated.length > 0;
  }

  async retire(executor: Executor = this.db, id: number, retiredAt: Date): Promise<boolean> {
    const updated = await executor
      .update(specialties)
      .set({ retiredAt })
      .where(eq(specialties.id, id))
      .returning();

    return updated.length > 0;
  }
}
