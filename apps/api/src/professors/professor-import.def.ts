import { Inject, Injectable } from '@nestjs/common';
import {
  type ImportColumn,
  normalizeName,
  professorImportColumns,
  type ProfessorImportRow,
  professorRowSchema,
  type RowIssue,
} from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  professorAssignments,
  professors,
  professorYears,
} from '../db/schema/index';
import type { ApiImportDefinition, ImportContext } from '../imports/registry';
import type { AliasesService } from '../aliases/aliases.service';
import { resolveSubject } from '../subjects/subject-resolver';

@Injectable()
export class ProfessorImportDef implements ApiImportDefinition<ProfessorImportRow> {
  readonly kind = 'PROFESSORS';
  readonly columns: ImportColumn[] = professorImportColumns;
  readonly rowSchema = professorRowSchema;
  readonly allowPreviousYear = false;

  constructor(@Inject(DB) private readonly db: Database) {}

  async resolveSubject(
    raw: string,
    adviserId: number,
    aliases?: AliasesService,
  ): Promise<string | null> {
    return resolveSubject(raw, adviserId, aliases, this.db);
  }

  async resolve(
    rows: Array<{ row: number; value: ProfessorImportRow }>,
    ctx: ImportContext,
  ): Promise<RowIssue[]> {
    const issues: RowIssue[] = [];

    const existingClasses = await this.db
      .select({ id: classes.id, code: classes.code })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, ctx.scope.adviserId),
          eq(classes.schoolYearId, ctx.scope.yearId),
          isNull(classes.archivedAt),
        ),
      );
    const classCodeSet = new Set(existingClasses.map((c) => c.code));

    for (const r of rows) {
      const subjectCode = await this.resolveSubject(
        r.value.subject,
        ctx.scope.adviserId,
        ctx.aliases,
      );
      if (!subjectCode) {
        issues.push({
          row: r.row,
          column: 'subject',
          code: 'SUBJECT_UNKNOWN',
          value: r.value.subject,
        });
      }

      for (const classCode of r.value.classes) {
        if (!classCodeSet.has(classCode)) {
          issues.push({
            row: r.row,
            column: 'classes',
            code: 'CLASS_MISSING',
            value: classCode,
          });
        }
      }
    }

    return issues;
  }

  async commit(
    rows: ProfessorImportRow[],
    ctx: ImportContext & { tx: Database },
  ): Promise<{ committed: number }> {
    const existingClasses = await ctx.tx
      .select({ id: classes.id, code: classes.code })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, ctx.scope.adviserId),
          eq(classes.schoolYearId, ctx.scope.yearId),
          isNull(classes.archivedAt),
        ),
      );
    const classMap = new Map(existingClasses.map((c) => [c.code, c.id]));

    let count = 0;
    for (const r of rows) {
      const fullName = r.fullName.trim();
      const normalizedName = normalizeName(fullName);
      const subjectCode =
        (await this.resolveSubject(r.subject, ctx.scope.adviserId, ctx.aliases)) ?? 'MATH';

      // 1. Upsert professor by (adviserId, normalizedName, subjectCode)
      const [existingProf] = await ctx.tx
        .select({ id: professors.id })
        .from(professors)
        .where(
          and(
            eq(professors.adviserId, ctx.scope.adviserId),
            eq(professors.normalizedName, normalizedName),
            eq(professors.subjectCode, subjectCode),
          ),
        );

      let profId: number;
      if (existingProf) {
        profId = existingProf.id;
        await ctx.tx
          .update(professors)
          .set({
            fullName,
            phone: r.phone ?? undefined,
            email: r.email ?? undefined,
            updatedAt: new Date(),
          })
          .where(eq(professors.id, profId));
      } else {
        const [newProf] = await ctx.tx
          .insert(professors)
          .values({
            adviserId: ctx.scope.adviserId,
            fullName,
            normalizedName,
            subjectCode,
            phone: r.phone ?? null,
            email: r.email ?? null,
          })
          .returning();
        profId = newProf!.id;
      }

      // 2. Upsert professor_years
      await ctx.tx
        .insert(professorYears)
        .values({
          professorId: profId,
          schoolYearId: ctx.scope.yearId,
          isActive: true,
          isCoordinator: false,
          freeSlots: [],
        })
        .onConflictDoUpdate({
          target: [professorYears.professorId, professorYears.schoolYearId],
          set: {
            isActive: true,
            updatedAt: new Date(),
          },
        });

      // 3. Upsert assignments
      for (const code of r.classes) {
        const classId = classMap.get(code);
        if (classId) {
          await ctx.tx
            .insert(professorAssignments)
            .values({
              professorId: profId,
              classId,
              subjectCode,
              schoolYearId: ctx.scope.yearId,
            })
            .onConflictDoUpdate({
              target: [
                professorAssignments.classId,
                professorAssignments.subjectCode,
                professorAssignments.schoolYearId,
              ],
              set: {
                professorId: profId,
                updatedAt: new Date(),
              },
            });
        }
      }

      count++;
    }

    return { committed: count };
  }
}
