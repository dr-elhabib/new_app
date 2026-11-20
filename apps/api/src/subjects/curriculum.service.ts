import { Inject, Injectable } from '@nestjs/common';
import { type LevelRow, type SchoolType, type StreamRow, type SubjectRow } from '@oriachad/shared';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { curriculum, levels, streams, subjects } from '../db/schema/index';

export interface CurriculumEntry {
  subjectCode: string;
  nameAr: string;
  coefficient: number;
}

@Injectable()
export class CurriculumService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async listSubjects(options?: {
    schoolType?: SchoolType | null;
    level?: string;
    stream?: string | null;
  }): Promise<SubjectRow[]> {
    if (options?.level) {
      const classSubjects = await this.getSubjectsForClass(options.level, options.stream ?? null);
      if (classSubjects.length > 0) {
        return classSubjects.map((cs) => ({
          code: cs.subjectCode,
          nameAr: cs.nameAr,
          schoolTypes: options.schoolType ? [options.schoolType] : [],
        }));
      }
    }

    const all = await this.db
      .select({
        code: subjects.code,
        nameAr: subjects.nameAr,
        schoolTypes: subjects.schoolTypes,
      })
      .from(subjects)
      .orderBy(subjects.code);

    if (options?.schoolType) {
      return all.filter((s) => s.schoolTypes?.includes(options.schoolType!));
    }
    return all;
  }

  async listLevels(schoolType?: SchoolType | null): Promise<LevelRow[]> {
    const conditions = [];
    if (schoolType) {
      conditions.push(eq(levels.schoolType, schoolType));
    }

    return this.db
      .select({
        id: levels.id,
        code: levels.code,
        nameAr: levels.nameAr,
        schoolType: levels.schoolType,
        orderIndex: levels.orderIndex,
      })
      .from(levels)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(levels.orderIndex);
  }

  async listStreams(options?: {
    level?: string;
    schoolType?: SchoolType | null;
  }): Promise<StreamRow[]> {
    if (options?.schoolType && options.schoolType !== 'SECONDARY') {
      return [];
    }

    const streamRows = await this.db
      .select({
        id: streams.id,
        code: streams.code,
        nameAr: streams.nameAr,
      })
      .from(streams)
      .orderBy(streams.code);

    const curriculumRows = await this.db
      .select({
        streamId: curriculum.streamId,
        levelCode: levels.code,
      })
      .from(curriculum)
      .innerJoin(levels, eq(levels.id, curriculum.levelId))
      .where(sql`${curriculum.streamId} is not null`);

    const levelsByStream = new Map<number, Set<string>>();
    for (const r of curriculumRows) {
      if (!r.streamId) continue;
      const set = levelsByStream.get(r.streamId) ?? new Set<string>();
      set.add(r.levelCode);
      levelsByStream.set(r.streamId, set);
    }

    const result = streamRows.map((s) => ({
      ...s,
      levels: Array.from(levelsByStream.get(s.id) ?? []),
    }));

    if (options?.level) {
      return result.filter((s) => s.levels?.includes(options.level!));
    }
    return result;
  }

  async getSubjectsForClass(
    level: string,
    stream: string | null,
    db?: Database,
  ): Promise<CurriculumEntry[]> {
    const d = db ?? this.db;

    const [levelRow] = await d
      .select({ id: levels.id, schoolType: levels.schoolType })
      .from(levels)
      .where(eq(levels.code, level));

    if (!levelRow) return [];

    if (levelRow.schoolType === 'SECONDARY' && !stream) return [];

    let streamId: number | null = null;
    if (stream) {
      const [streamRow] = await d
        .select({ id: streams.id })
        .from(streams)
        .where(eq(streams.code, stream));
      if (!streamRow) return [];
      streamId = streamRow.id;
    }

    const streamCondition = streamId
      ? eq(curriculum.streamId, streamId)
      : isNull(curriculum.streamId);

    const rows = await d
      .select({
        subjectCode: curriculum.subjectCode,
        nameAr: subjects.nameAr,
        coefficient: curriculum.coefficient,
      })
      .from(curriculum)
      .innerJoin(subjects, eq(subjects.code, curriculum.subjectCode))
      .where(
        and(eq(curriculum.levelId, levelRow.id), streamCondition),
      )
      .orderBy(curriculum.coefficient);

    return rows.reverse();
  }
}
