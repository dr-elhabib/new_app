import { Inject, Injectable } from '@nestjs/common';
import {
  type ImportColumn,
  normalizeArabic,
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
  DEFAULT_SUBJECTS,
  professorAssignments,
  professors,
  professorYears,
  subjects,
} from '../db/schema/index';
import type { ApiImportDefinition, ImportContext } from '../imports/registry';
import type { AliasesService } from '../aliases/aliases.service';

const SUBJECT_SYNONYMS: Record<string, string[]> = {
  MATH: ['رياضيات', 'الرياضيات', 'رياضيات عامة', 'math', 'mathematiques', 'mathematics'],
  PHY: [
    'علوم فيزيائية',
    'علوم فيزيائيه',
    'فيزياء',
    'فيزياء وتكنولوجيا',
    'العلوم الفيزيائية',
    'العلوم الفيزيائية والتكنولوجيا',
    'physique',
    'physics',
    'phy',
    'phys',
  ],
  SVT: [
    'علوم طبيعية',
    'علوم طبيعيه',
    'علوم الطبيعة والحياة',
    'علوم الطبيعه والحياه',
    'علوم',
    'العلوم الطبيعية',
    'svt',
    'sciences',
  ],
  AR: [
    'لغة عربية',
    'لغة عربيه',
    'اللغة العربية',
    'عربية',
    'عربيه',
    'ادب عربي',
    'arabe',
    'arabic',
    'ar',
    'arab',
  ],
  FR: [
    'لغة فرنسية',
    'لغة فرنسيه',
    'اللغة الفرنسية',
    'فرنسية',
    'فرنسيه',
    'francais',
    'french',
    'fr',
    'fran',
  ],
  EN: [
    'لغة إنجليزية',
    'لغة انجليزية',
    'اللغة الإنجليزية',
    'اللغة الانجليزية',
    'إنجليزية',
    'انجليزية',
    'anglais',
    'english',
    'en',
    'eng',
  ],
  HG: [
    'تاريخ وجغرافيا',
    'التاريخ والجغرافيا',
    'اجتماعيات',
    'الاجتماعيات',
    'تاريخ',
    'جغرافيا',
    'histoire geo',
    'hg',
    'hist',
  ],
  ISL: [
    'تربية إسلامية',
    'تربية اسلامية',
    'التربية الإسلامية',
    'علوم إسلامية',
    'علوم اسلامية',
    'العلوم الإسلامية',
    'اسلامية',
    'education islamique',
    'isl',
    'islam',
  ],
  CIV: ['تربية مدنية', 'التربية المدنية', 'مدنية', 'education civique', 'civ'],
  PHIL: ['فلسفة', 'الفلسفة', 'philosophie', 'phil'],
  TECH: ['تكنولوجيا', 'التكنولوجيا', 'technologie', 'tech'],
  ECO: ['اقتصاد', 'اقتصاد ومانجمنت', 'الاقتصاد والمانجمنت', 'economie', 'eco'],
  GEST: ['قانون', 'تسيير واقتصاد', 'القانون والمالية', 'gestion', 'gest'],
  TAM: ['أمازيغية', 'امازيغية', 'اللغة الأمازيغية', 'tamazight', 'tam'],
  ART: ['تربية فنية', 'تربية تشكيلية', 'رسم وموسيقى', 'التربية التشكيلية والموسيقية', 'arts', 'art'],
  SPORT: [
    'تربية بدنية',
    'رياضة',
    'التربية البدنية والرياضية',
    'تربية بدنية ورياضية',
    'eps',
    'sport',
  ],
};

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
    if (!raw) return null;
    const clean = raw.trim();
    const upper = clean.toUpperCase();

    // 1. Check direct subject code
    for (const s of DEFAULT_SUBJECTS) {
      if (s.code.toUpperCase() === upper) return s.code;
    }

    // 2. Check synonyms
    const norm = normalizeArabic(clean);
    for (const [code, syns] of Object.entries(SUBJECT_SYNONYMS)) {
      if (syns.some((syn) => normalizeArabic(syn) === norm)) {
        return code;
      }
    }

    // 3. Check alias resolution
    if (aliases) {
      const alias = await aliases.resolve(adviserId, 'SUBJECT', clean);
      if (alias) {
        const aliasUpper = alias.toUpperCase();
        for (const s of DEFAULT_SUBJECTS) {
          if (s.code.toUpperCase() === aliasUpper) return s.code;
        }
        for (const [code, syns] of Object.entries(SUBJECT_SYNONYMS)) {
          if (syns.some((syn) => normalizeArabic(syn) === normalizeArabic(alias))) {
            return code;
          }
        }
      }
    }

    // 4. Check DB subjects by nameAr
    const dbSubjects = await this.db.select().from(subjects);
    for (const s of dbSubjects) {
      if (normalizeArabic(s.nameAr) === norm || s.code.toUpperCase() === upper) {
        return s.code;
      }
    }

    return null;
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
