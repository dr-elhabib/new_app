import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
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
