import { Injectable } from '@nestjs/common';
import { type LevelRow, type SchoolType, type StreamRow, type SubjectRow } from '@oriachad/shared';
import type { Executor } from '../db/client';
import { type CurriculumEntry, CurriculumRepository } from './curriculum.repository';

export type { CurriculumEntry };

@Injectable()
export class CurriculumService {
  constructor(private readonly repo: CurriculumRepository) {}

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

    const all = await this.repo.listAllSubjects(this.repo.executor);
    if (options?.schoolType) {
      return all.filter((s) => s.schoolTypes?.includes(options.schoolType!));
    }
    return all;
  }

  listLevels(schoolType?: SchoolType | null): Promise<LevelRow[]> {
    return this.repo.listLevels(this.repo.executor, schoolType);
  }

  async listStreams(options?: {
    level?: string;
    schoolType?: SchoolType | null;
  }): Promise<StreamRow[]> {
    if (options?.schoolType && options.schoolType !== 'SECONDARY') return [];
    const result = await this.repo.listStreamsWithLevels(this.repo.executor);
    if (options?.level) {
      return result.filter((s) => s.levels?.includes(options.level!));
    }
    return result;
  }

  getSubjectsForClass(
    level: string,
    stream: string | null,
    executor: Executor = this.repo.executor,
  ): Promise<CurriculumEntry[]> {
    return this.repo.getSubjectsForClass(executor, level, stream);
  }
}
