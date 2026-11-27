import { Inject, Injectable } from '@nestjs/common';
import type {
  GeneralStatisticsView,
  ProfessorStatItem,
  ProfessorStatListView,
  ProfessorsMainStatsItem,
  ProfessorsMainStatsView,
  StudentStatItem,
  StudentStatListView,
  StudentsMainClassRow,
  StudentsMainStatsView,
} from '@oriachad/shared';
import { and, asc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  followUps,
  interviews,
  levels,
  professorAssignments,
  professors,
  professorYears,
  streams,
  students,
  subjects,
} from '../db/schema/index';

const STUDENT_STATUS_AR: Record<string, string> = {
  ACTIVE: 'متمدرس',
  TRANSFERRED: 'محوّل',
  REMOVED: 'مشطوب',
};

const DAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];

@Injectable()
export class StatisticsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async getGeneral(
    executor: Executor = this.db,
    scope: OwnerScope,
  ): Promise<GeneralStatisticsView> {
    const [classCountRow] = await executor
      .select({ count: sql<number>`count(*)::int` })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      );

    const studentRows = await executor
      .select({
        sex: students.sex,
        status: students.status,
      })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentId, students.id))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
        ),
      );

    let activeStudentsCount = 0;
    let maleStudentsCount = 0;
    let femaleStudentsCount = 0;
    let transferredStudentsCount = 0;
    let removedStudentsCount = 0;
    for (const s of studentRows) {
      if (s.status === 'ACTIVE') {
        activeStudentsCount += 1;
        if (s.sex === 'M') maleStudentsCount += 1;
        else femaleStudentsCount += 1;
      } else if (s.status === 'TRANSFERRED') {
        transferredStudentsCount += 1;
      } else if (s.status === 'REMOVED') {
        removedStudentsCount += 1;
      }
    }

    const profRows = await executor
      .select({
        isCoordinator: professorYears.isCoordinator,
      })
      .from(professorYears)
      .innerJoin(professors, eq(professorYears.professorId, professors.id))
      .where(
        and(
          eq(professorYears.schoolYearId, scope.yearId),
          eq(professors.adviserId, scope.adviserId),
        ),
      );

    const [interviewCountRow] = await executor
      .select({ count: sql<number>`count(*)::int` })
      .from(interviews)
      .where(
        and(
          eq(interviews.adviserId, scope.adviserId),
          eq(interviews.schoolYearId, scope.yearId),
        ),
      );

    const followUpRows = await executor
      .select({ status: followUps.status })
      .from(followUps)
      .where(
        and(
          eq(followUps.adviserId, scope.adviserId),
          eq(followUps.schoolYearId, scope.yearId),
          isNull(followUps.archivedAt),
        ),
      );

    return {
      classesCount: classCountRow?.count ?? 0,
      activeStudentsCount,
      maleStudentsCount,
      femaleStudentsCount,
      transferredStudentsCount,
      removedStudentsCount,
      professorsCount: profRows.length,
      coordinatorsCount: profRows.filter((p) => p.isCoordinator).length,
      interviewsCount: interviewCountRow?.count ?? 0,
      openFollowUpsCount: followUpRows.filter((f) => f.status === 'OPEN').length,
      closedFollowUpsCount: followUpRows.filter((f) => f.status !== 'OPEN').length,
    };
  }

  async getStudentsMains(
    executor: Executor = this.db,
    scope: OwnerScope,
  ): Promise<StudentsMainStatsView> {
    const classRows = await executor
      .select({
        id: classes.id,
        code: classes.code,
        levelNameAr: levels.nameAr,
        specialtyNameAr: streams.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(classes.levelId, levels.id))
      .leftJoin(streams, eq(classes.specialtyId, streams.id))
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      )
      .orderBy(asc(levels.orderIndex), asc(classes.code));

    const enrollmentRows = await executor
      .select({
        classId: enrollments.classId,
        sex: students.sex,
        repeating: enrollments.repeating,
      })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentId, students.id))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );

    const byClass = new Map<number, { total: number; male: number; female: number; repeaters: number }>();
    for (const e of enrollmentRows) {
      const entry = byClass.get(e.classId) ?? { total: 0, male: 0, female: 0, repeaters: 0 };
      entry.total += 1;
      if (e.sex === 'M') entry.male += 1;
      else entry.female += 1;
      if (e.repeating) entry.repeaters += 1;
      byClass.set(e.classId, entry);
    }

    const rows: StudentsMainClassRow[] = classRows.map((c) => {
      const counts = byClass.get(c.id) ?? { total: 0, male: 0, female: 0, repeaters: 0 };
      return {
        classId: c.id,
        classCode: c.code,
        levelNameAr: c.levelNameAr,
        specialtyNameAr: c.specialtyNameAr ?? null,
        ...counts,
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        total: acc.total + r.total,
        male: acc.male + r.male,
        female: acc.female + r.female,
        repeaters: acc.repeaters + r.repeaters,
      }),
      { total: 0, male: 0, female: 0, repeaters: 0 },
    );

    return { rows, totals };
  }

  async getStudentsListByFilter(
    executor: Executor = this.db,
    scope: OwnerScope,
    kind: 'breaks' | 'diseases' | 'needs' | 'orphans',
  ): Promise<StudentStatListView> {
    const filterCond = (() => {
      switch (kind) {
        case 'breaks':
          return ne(students.status, 'ACTIVE');
        case 'diseases':
          return eq(students.hasChronicDisease, true);
        case 'needs':
          return or(
            eq(students.isNeedy, true),
            sql`nullif(trim(${students.specialNeeds}), '') is not null`,
          )!;
        case 'orphans':
          return or(
            eq(students.isOrphan, true),
            eq(students.isFatherOrphan, true),
            eq(students.isMotherOrphan, true),
          )!;
      }
    })();

    const rows = await executor
      .select({
        id: students.id,
        fullName: students.fullName,
        sex: students.sex,
        birthDate: students.birthDate,
        status: students.status,
        leftOn: students.leftOn,
        hasChronicDisease: students.hasChronicDisease,
        healthNotes: students.healthNotes,
        specialNeeds: students.specialNeeds,
        isNeedy: students.isNeedy,
        isOrphan: students.isOrphan,
        isFatherOrphan: students.isFatherOrphan,
        isMotherOrphan: students.isMotherOrphan,
        classCode: classes.code,
      })
      .from(enrollments)
      .innerJoin(students, eq(enrollments.studentId, students.id))
      .leftJoin(classes, eq(enrollments.classId, classes.id))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          filterCond,
        ),
      )
      .orderBy(asc(classes.code), asc(students.fullName));

    const items: StudentStatItem[] = rows.map((r) => {
      let detailAr = '';
      if (kind === 'breaks') {
        const label = STUDENT_STATUS_AR[r.status] ?? r.status;
        detailAr = r.leftOn ? `${label} (${r.leftOn})` : label;
      } else if (kind === 'diseases') {
        detailAr = r.healthNotes?.trim() || 'مرض مزمن';
      } else if (kind === 'needs') {
        const parts: string[] = [];
        if (r.specialNeeds?.trim()) parts.push(r.specialNeeds.trim());
        if (r.isNeedy) parts.push('معوز');
        detailAr = parts.join(' — ') || 'احتياجات خاصة';
      } else {
        const parts: string[] = [];
        if (r.isFatherOrphan) parts.push('يتيم الأب');
        if (r.isMotherOrphan) parts.push('يتيم الأم');
        if (parts.length === 0 && r.isOrphan) parts.push('يتيم');
        detailAr = parts.join(' و ');
      }
      return {
        id: r.id,
        fullName: r.fullName,
        sex: r.sex,
        birthDate: r.birthDate,
        classCode: r.classCode ?? null,
        status: r.status,
        detailAr,
      };
    });

    return { total: items.length, items };
  }

  async getProfessorsMains(
    executor: Executor = this.db,
    scope: OwnerScope,
  ): Promise<ProfessorsMainStatsView> {
    const profRows = await executor
      .select({
        id: professors.id,
        fullName: professors.fullName,
        subjectCode: professors.subjectCode,
        subjectNameAr: subjects.nameAr,
        phone: professors.phone,
        email: professors.email,
        isCoordinator: professorYears.isCoordinator,
        isActive: professorYears.isActive,
      })
      .from(professorYears)
      .innerJoin(professors, eq(professorYears.professorId, professors.id))
      .innerJoin(subjects, eq(professors.subjectCode, subjects.code))
      .where(
        and(
          eq(professorYears.schoolYearId, scope.yearId),
          eq(professors.adviserId, scope.adviserId),
        ),
      )
      .orderBy(asc(subjects.nameAr), asc(professors.fullName));

    const assignmentRows = await executor
      .select({
        professorId: professorAssignments.professorId,
      })
      .from(professorAssignments)
      .innerJoin(professors, eq(professorAssignments.professorId, professors.id))
      .where(
        and(
          eq(professorAssignments.schoolYearId, scope.yearId),
          eq(professors.adviserId, scope.adviserId),
        ),
      );

    const classCounts = new Map<number, number>();
    for (const a of assignmentRows) {
      classCounts.set(a.professorId, (classCounts.get(a.professorId) ?? 0) + 1);
    }

    const items: ProfessorsMainStatsItem[] = profRows.map((p) => ({
      id: p.id,
      fullName: p.fullName,
      subjectCode: p.subjectCode,
      subjectNameAr: p.subjectNameAr,
      isCoordinator: p.isCoordinator,
      isActive: p.isActive,
      classesCount: classCounts.get(p.id) ?? 0,
      phone: p.phone,
      email: p.email,
    }));

    return { total: items.length, items };
  }

  async getProfessorsListByFilter(
    executor: Executor = this.db,
    scope: OwnerScope,
    kind: 'breaks' | 'coordinators',
  ): Promise<ProfessorStatListView> {
    const rows = await executor
      .select({
        id: professors.id,
        fullName: professors.fullName,
        subjectCode: professors.subjectCode,
        subjectNameAr: subjects.nameAr,
        isCoordinator: professorYears.isCoordinator,
        isActive: professorYears.isActive,
        freeSlots: professorYears.freeSlots,
      })
      .from(professorYears)
      .innerJoin(professors, eq(professorYears.professorId, professors.id))
      .innerJoin(subjects, eq(professors.subjectCode, subjects.code))
      .where(
        and(
          eq(professorYears.schoolYearId, scope.yearId),
          eq(professors.adviserId, scope.adviserId),
          kind === 'coordinators'
            ? eq(professorYears.isCoordinator, true)
            : eq(professorYears.isActive, true),
        ),
      )
      .orderBy(asc(subjects.nameAr), asc(professors.fullName));

    const items: ProfessorStatItem[] = [];
    for (const r of rows) {
      if (kind === 'breaks') {
        const slots = Array.isArray(r.freeSlots) ? r.freeSlots : [];
        if (slots.length === 0) continue;
        const formatted = slots
          .map((s) => `${DAY_AR[s.day] ?? `يوم ${s.day}`} (ح${s.period})`)
          .join('، ');
        items.push({
          id: r.id,
          fullName: r.fullName,
          subjectCode: r.subjectCode,
          subjectNameAr: r.subjectNameAr,
          isCoordinator: r.isCoordinator,
          isActive: r.isActive,
          detailAr: formatted,
        });
      } else {
        items.push({
          id: r.id,
          fullName: r.fullName,
          subjectCode: r.subjectCode,
          subjectNameAr: r.subjectNameAr,
          isCoordinator: r.isCoordinator,
          isActive: r.isActive,
          detailAr: 'أستاذ منسق',
        });
      }
    }

    return { total: items.length, items };
  }
}
