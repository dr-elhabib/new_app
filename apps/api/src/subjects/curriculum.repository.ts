import { Inject, Injectable } from '@nestjs/common';
import { type LevelRow, type SchoolType, type StreamRow } from '@oriachad/shared';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { curriculum, levels, streams, subjects } from '../db/schema/index';

export interface CurriculumEntry {
  subjectCode: string;
  nameAr: string;
  coefficient: number;
}

@Injectable()
export class CurriculumRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  listAllSubjects(executor: Executor = this.db) {
    return executor
      .select({
        code: subjects.code,
        nameAr: subjects.nameAr,
        schoolTypes: subjects.schoolTypes,
      })
      .from(subjects)
      .orderBy(subjects.code);
  }

  listLevels(executor: Executor = this.db, schoolType?: SchoolType | null): Promise<LevelRow[]> {
    return executor
      .select({
        id: levels.id,
        code: levels.code,
        nameAr: levels.nameAr,
        schoolType: levels.schoolType,
        orderIndex: levels.orderIndex,
      })
      .from(levels)
      .where(schoolType ? eq(levels.schoolType, schoolType) : undefined)
      .orderBy(levels.orderIndex);
  }

  async listStreamsWithLevels(executor: Executor = this.db): Promise<StreamRow[]> {
    const [streamRows, curriculumRows] = await Promise.all([
      executor
        .select({ id: streams.id, code: streams.code, nameAr: streams.nameAr })
        .from(streams)
        .orderBy(streams.code),
      executor
        .select({ streamId: curriculum.streamId, levelCode: levels.code })
        .from(curriculum)
        .innerJoin(levels, eq(levels.id, curriculum.levelId))
        .where(sql`${curriculum.streamId} is not null`),
    ]);

    const levelsByStream = new Map<number, Set<string>>();
    for (const r of curriculumRows) {
      if (!r.streamId) continue;
      const set = levelsByStream.get(r.streamId) ?? new Set<string>();
      set.add(r.levelCode);
      levelsByStream.set(r.streamId, set);
    }

    return streamRows.map((s) => ({
      ...s,
      levels: Array.from(levelsByStream.get(s.id) ?? []),
    }));
  }

  async getSubjectsForClass(
    executor: Executor = this.db,
    level: string,
    stream: string | null,
  ): Promise<CurriculumEntry[]> {
    const [levelRow] = await executor
      .select({ id: levels.id, schoolType: levels.schoolType })
      .from(levels)
      .where(eq(levels.code, level));
    if (!levelRow) return [];
    if (levelRow.schoolType === 'SECONDARY' && !stream) return [];

    let streamId: number | null = null;
    if (stream) {
      const [streamRow] = await executor
        .select({ id: streams.id })
        .from(streams)
        .where(eq(streams.code, stream));
      if (!streamRow) return [];
      streamId = streamRow.id;
    }

    const rows = await executor
      .select({
        subjectCode: curriculum.subjectCode,
        nameAr: subjects.nameAr,
        coefficient: curriculum.coefficient,
      })
      .from(curriculum)
      .innerJoin(subjects, eq(subjects.code, curriculum.subjectCode))
      .where(
        and(
          eq(curriculum.levelId, levelRow.id),
          streamId ? eq(curriculum.streamId, streamId) : isNull(curriculum.streamId),
        ),
      )
      .orderBy(curriculum.coefficient);

    return rows.reverse().map((r) => ({
      subjectCode: r.subjectCode,
      nameAr: r.nameAr,
      coefficient: Number(r.coefficient),
    }));
  }
}
