import { Inject, Injectable } from '@nestjs/common';
import { type GradeImportRow, normalizeName } from '@oriachad/shared';
import { and, eq } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { gradeMatches, students } from '../db/schema/index';

export type MatchResult =
  | { kind: 'EXACT'; studentId: number }
  | { kind: 'REMEMBERED'; studentId: number }
  | { kind: 'SKIP' }
  | {
      kind: 'UNMATCHED';
      candidates: Array<{ studentId: number; fullName: string; birthDate: string; classCode?: string }>;
    };

@Injectable()
export class MatchingService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async match(
    scope: OwnerScope,
    rows: Array<{ row: number; value: GradeImportRow }>,
    db: Database = this.db,
  ): Promise<Map<number, MatchResult>> {
    // 1. Fetch all active students for this adviser
    const allStudents = await db
      .select({
        id: students.id,
        fullName: students.fullName,
        normalizedName: students.normalizedName,
        birthDate: students.birthDate,
      })
      .from(students)
      .where(and(eq(students.adviserId, scope.adviserId), eq(students.status, 'ACTIVE')));

    // 2. Fetch grade_matches for scope.yearId
    const rememberedMatches = await db
      .select()
      .from(gradeMatches)
      .where(
        and(
          eq(gradeMatches.adviserId, scope.adviserId),
          eq(gradeMatches.schoolYearId, scope.yearId),
        ),
      );

    const resultMap = new Map<number, MatchResult>();

    for (const r of rows) {
      const { fullName, birthDate } = r.value;
      const normName = normalizeName(fullName);

      // Rule 1: exactly one student with normalizedName + birthDate -> EXACT
      const byNameAndBirth = allStudents.filter(
        (s) => s.normalizedName === normName && s.birthDate === birthDate,
      );
      if (byNameAndBirth.length === 1) {
        resultMap.set(r.row, { kind: 'EXACT', studentId: byNameAndBirth[0]!.id });
        continue;
      }

      // Rule 1b: Inverted name order with same birthDate (e.g. "prenom nom" vs "nom prenom")
      const tokens = normName.split(/\s+/).filter(Boolean);
      const invertedNormName = tokens.length >= 2 ? tokens.slice().reverse().join(' ') : null;
      if (invertedNormName) {
        const byInverted = allStudents.filter(
          (s) => s.normalizedName === invertedNormName && s.birthDate === birthDate,
        );
        if (byInverted.length === 1) {
          resultMap.set(r.row, { kind: 'EXACT', studentId: byInverted[0]!.id });
          continue;
        }
      }

      // Rule 2: a grade_matches row for this year -> REMEMBERED or SKIP
      const remembered = rememberedMatches.find(
        (m) =>
          (m.rawNormalizedName === normName || (invertedNormName && m.rawNormalizedName === invertedNormName)) &&
          m.birthDate === birthDate,
      );
      if (remembered) {
        if (remembered.studentId === null) {
          resultMap.set(r.row, { kind: 'SKIP' });
        } else {
          resultMap.set(r.row, { kind: 'REMEMBERED', studentId: remembered.studentId });
        }
        continue;
      }

      // Rule 3: UNMATCHED with up to 5 candidates
      const candidatesMap = new Map<
        number,
        { studentId: number; fullName: string; birthDate: string }
      >();

      // 3a. Same name & birthDate (e.g. 2 ambiguous students)
      for (const s of byNameAndBirth) {
        candidatesMap.set(s.id, {
          studentId: s.id,
          fullName: s.fullName,
          birthDate: s.birthDate,
        });
      }

      // 3b. Same birth date
      for (const s of allStudents.filter((s) => s.birthDate === birthDate)) {
        if (candidatesMap.size >= 5) break;
        candidatesMap.set(s.id, {
          studentId: s.id,
          fullName: s.fullName,
          birthDate: s.birthDate,
        });
      }

      // 3c. Same normalized name
      for (const s of allStudents.filter((s) => s.normalizedName === normName)) {
        if (candidatesMap.size >= 5) break;
        candidatesMap.set(s.id, {
          studentId: s.id,
          fullName: s.fullName,
          birthDate: s.birthDate,
        });
      }

      resultMap.set(r.row, {
        kind: 'UNMATCHED',
        candidates: Array.from(candidatesMap.values()).slice(0, 5),
      });
    }

    return resultMap;
  }
}
