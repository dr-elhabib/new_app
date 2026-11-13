import { Inject, Injectable } from '@nestjs/common';
import { AppError, type ClassRow, ErrorCode, parseClassCode } from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { classes, enrollments, students } from '../db/schema/index';

@Injectable()
export class ClassesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async ensureClasses(
    tx: Database,
    scope: OwnerScope,
    codes: string[],
  ): Promise<Map<string, number>> {
    const codeMap = new Map<string, number>();
    if (codes.length === 0) return codeMap;

    const existing = await tx
      .select({ id: classes.id, code: classes.code })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      );

    for (const c of existing) {
      codeMap.set(c.code, c.id);
    }

    for (const code of codes) {
      if (!codeMap.has(code)) {
        const parsed = parseClassCode(code);
        const level = parsed?.level ?? 'UNKNOWN';
        const stream = parsed?.stream ?? null;

        const [inserted] = await tx
          .insert(classes)
          .values({
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            code,
            level,
            stream,
          })
          .returning();
        if (inserted) {
          codeMap.set(inserted.code, inserted.id);
        }
      }
    }

    return codeMap;
  }

  async list(scope: OwnerScope): Promise<ClassRow[]> {
    const classList = await this.db
      .select()
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      )
      .orderBy(classes.code);

    const result: ClassRow[] = [];

    for (const c of classList) {
      const enrolledStudents = await this.db
        .select({
          sex: students.sex,
          repeating: enrollments.repeating,
        })
        .from(enrollments)
        .innerJoin(students, eq(students.id, enrollments.studentId))
        .where(
          and(
            eq(enrollments.classId, c.id),
            eq(enrollments.schoolYearId, scope.yearId),
            eq(students.status, 'ACTIVE'),
          ),
        );

      const headcount = enrolledStudents.length;
      const boys = enrolledStudents.filter((s) => s.sex === 'M').length;
      const girls = enrolledStudents.filter((s) => s.sex === 'F').length;
      const repeaters = enrolledStudents.filter((s) => s.repeating).length;

      result.push({
        id: c.id,
        code: c.code,
        level: c.level,
        stream: c.stream,
        headcount,
        boys,
        girls,
        repeaters,
      });
    }

    return result;
  }

  async get(scope: OwnerScope, id: number) {
    const [cls] = await this.db
      .select()
      .from(classes)
      .where(
        and(
          eq(classes.id, id),
          eq(classes.adviserId, scope.adviserId),
        ),
      );

    if (!cls) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    return cls;
  }
}
