import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type AvailabilityPresetView,
  type AvailabilitySlot,
  type CreateAvailabilityPresetInput,
  ErrorCode,
  type ReviewCardSettings,
  type ReviewCardStatus,
  type ReviewTaskType,
  Term,
  UpdateReviewCardSettingsInput,
} from '@oriachad/shared';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  curriculum,
  enrollments,
  grades,
  holidays,
  levels,
  reviewAvailabilityPresets,
  reviewCardBatches,
  reviewCards,
  reviewCardSettings,
  reviewCardSlots,
  reviewCardSubjects,
  students,
  subjects,
  termAverages,
  terms,
} from '../db/schema/index';

@Injectable()
export class ReviewCardsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findOrCreateSettings(
    scope: OwnerScope,
    executor: Executor = this.db,
  ): Promise<ReviewCardSettings> {
    const existing = await executor
      .select()
      .from(reviewCardSettings)
      .where(eq(reviewCardSettings.adviserId, scope.adviserId))
      .limit(1);

    const row =
      existing[0] ??
      (
        await executor
          .insert(reviewCardSettings)
          .values({ adviserId: scope.adviserId })
          .onConflictDoNothing()
          .returning()
      )[0] ??
      (
        await executor
          .select()
          .from(reviewCardSettings)
          .where(eq(reviewCardSettings.adviserId, scope.adviserId))
          .limit(1)
      )[0];

    if (!row) {
      throw new Error('Failed to load review card settings');
    }

    return {
      primaryMinMinutes: row.primaryMinMinutes,
      secondary1MinMinutes: row.secondary1MinMinutes,
      secondary2MinMinutes: row.secondary2MinMinutes,
      primaryCoeffThreshold: row.primaryCoeffThreshold,
      secondary1CoeffThreshold: row.secondary1CoeffThreshold,
      minDaysBeforeExam: row.minDaysBeforeExam,
      excludedSubjectCodes: row.excludedSubjectCodes,
    };
  }

  async updateSettings(
    scope: OwnerScope,
    patch: UpdateReviewCardSettingsInput,
  ): Promise<ReviewCardSettings> {
    await this.findOrCreateSettings(scope);
    const [updated] = await this.db
      .update(reviewCardSettings)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(eq(reviewCardSettings.adviserId, scope.adviserId))
      .returning();

    if (!updated) {
      throw new Error('Failed to update review card settings');
    }
    return {
      primaryMinMinutes: updated.primaryMinMinutes,
      secondary1MinMinutes: updated.secondary1MinMinutes,
      secondary2MinMinutes: updated.secondary2MinMinutes,
      primaryCoeffThreshold: updated.primaryCoeffThreshold,
      secondary1CoeffThreshold: updated.secondary1CoeffThreshold,
      minDaysBeforeExam: updated.minDaysBeforeExam,
      excludedSubjectCodes: updated.excludedSubjectCodes,
    };
  }

  async listPresets(scope: OwnerScope): Promise<AvailabilityPresetView[]> {
    const rows = await this.db
      .select()
      .from(reviewAvailabilityPresets)
      .where(eq(reviewAvailabilityPresets.adviserId, scope.adviserId))
      .orderBy(desc(reviewAvailabilityPresets.isDefault), reviewAvailabilityPresets.id);

    return rows.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      isDefault: r.isDefault,
      slots: r.slots,
    }));
  }

  async findPresetById(
    scope: OwnerScope,
    presetId: number,
  ): Promise<AvailabilityPresetView | null> {
    const [row] = await this.db
      .select()
      .from(reviewAvailabilityPresets)
      .where(
        and(
          eq(reviewAvailabilityPresets.id, presetId),
          eq(reviewAvailabilityPresets.adviserId, scope.adviserId),
        ),
      )
      .limit(1);

    if (!row) return null;
    return {
      id: row.id,
      nameAr: row.nameAr,
      isDefault: row.isDefault,
      slots: row.slots,
    };
  }

  async createPreset(
    scope: OwnerScope,
    input: CreateAvailabilityPresetInput,
    executor: Executor = this.db,
  ): Promise<AvailabilityPresetView> {
    if (input.isDefault) {
      await executor
        .update(reviewAvailabilityPresets)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(reviewAvailabilityPresets.adviserId, scope.adviserId));
    }

    const [row] = await executor
      .insert(reviewAvailabilityPresets)
      .values({
        adviserId: scope.adviserId,
        nameAr: input.nameAr,
        isDefault: input.isDefault ?? false,
        slots: input.slots,
      })
      .returning();

    if (!row) throw new Error('Failed to create preset');
    return {
      id: row.id,
      nameAr: row.nameAr,
      isDefault: row.isDefault,
      slots: row.slots,
    };
  }

  async deletePreset(scope: OwnerScope, presetId: number): Promise<boolean> {
    const deleted = await this.db
      .delete(reviewAvailabilityPresets)
      .where(
        and(
          eq(reviewAvailabilityPresets.id, presetId),
          eq(reviewAvailabilityPresets.adviserId, scope.adviserId),
        ),
      )
      .returning();
    return deleted.length > 0;
  }

  async findTermExamAndHolidays(scope: OwnerScope, targetTerm: Term) {
    const [termRow] = await this.db
      .select()
      .from(terms)
      .where(and(eq(terms.schoolYearId, scope.yearId), eq(terms.term, targetTerm)))
      .limit(1);

    const holidayRows = await this.db
      .select({ startsOn: holidays.startsOn, endsOn: holidays.endsOn })
      .from(holidays)
      .where(eq(holidays.schoolYearId, scope.yearId));

    return {
      examStartsOn: termRow?.examStartsOn ?? null,
      holidays: holidayRows,
    };
  }

  async countStudentsWithReferenceGrades(
    scope: OwnerScope,
    referenceTerm: Term,
  ): Promise<{ withGrades: number; withoutGrades: number }> {
    const activeEnrollments = await this.db
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );

    if (activeEnrollments.length === 0) {
      return { withGrades: 0, withoutGrades: 0 };
    }

    const studentIds = activeEnrollments.map((e) => e.studentId);
    const gradedRows = await this.db
      .selectDistinct({ studentId: grades.studentId })
      .from(grades)
      .where(
        and(
          ownedBy(grades, scope),
          eq(grades.term, referenceTerm),
          inArray(grades.studentId, studentIds),
        ),
      );

    const withGrades = gradedRows.length;
    return {
      withGrades,
      withoutGrades: Math.max(0, studentIds.length - withGrades),
    };
  }

  async listActiveStudentsForGeneration(
    scope: OwnerScope,
    filter: { studentIds?: number[]; classId?: number },
  ) {
    const conditions = [
      eq(enrollments.schoolYearId, scope.yearId),
      eq(students.adviserId, scope.adviserId),
      eq(students.status, 'ACTIVE'),
    ];

    if (filter.classId !== undefined) {
      conditions.push(eq(enrollments.classId, filter.classId));
    }
    if (filter.studentIds && filter.studentIds.length > 0) {
      conditions.push(inArray(students.id, filter.studentIds));
    }

    return this.db
      .select({
        studentId: students.id,
        studentNameAr: students.fullName,
        classId: classes.id,
        classCode: classes.code,
        levelId: classes.levelId,
        levelNameAr: levels.nameAr,
        streamId: classes.streamId,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .where(and(...conditions));
  }

  async listCurriculumForLevelStream(levelId: number, streamId: number | null) {
    return this.db
      .select({
        subjectCode: curriculum.subjectCode,
        subjectNameAr: subjects.nameAr,
        coefficient: curriculum.coefficient,
      })
      .from(curriculum)
      .innerJoin(subjects, eq(subjects.code, curriculum.subjectCode))
      .where(
        and(
          eq(curriculum.levelId, levelId),
          streamId === null ? isNull(curriculum.streamId) : eq(curriculum.streamId, streamId),
        ),
      );
  }

  async listStudentGradesForTerm(
    scope: OwnerScope,
    studentIds: number[],
    term: Term,
  ) {
    if (studentIds.length === 0) return [];
    return this.db
      .select({
        studentId: grades.studentId,
        subjectCode: grades.subjectCode,
        mark: grades.mark,
        isAbsent: grades.isAbsent,
      })
      .from(grades)
      .where(
        and(
          ownedBy(grades, scope),
          eq(grades.term, term),
          inArray(grades.studentId, studentIds),
        ),
      );
  }

  async listTermAveragesForStudents(
    scope: OwnerScope,
    studentIds: number[],
    term: Term,
  ) {
    if (studentIds.length === 0) return [];
    return this.db
      .select({
        studentId: termAverages.studentId,
        average: termAverages.value,
      })
      .from(termAverages)
      .where(
        and(
          ownedBy(termAverages, scope),
          eq(termAverages.term, term),
          inArray(termAverages.studentId, studentIds),
        ),
      );
  }

  async findExistingCardByStudentTerm(
    scope: OwnerScope,
    studentId: number,
    targetTerm: Term,
    executor: Executor = this.db,
  ) {
    const [row] = await executor
      .select()
      .from(reviewCards)
      .where(
        and(
          ownedBy(reviewCards, scope),
          eq(reviewCards.studentId, studentId),
          eq(reviewCards.targetTerm, targetTerm),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async createBatch(
    scope: OwnerScope,
    data: {
      sourceType: 'CLASS' | 'ANALYSIS' | 'CUSTOM';
      sourceRefId?: number;
      referenceTerm: Term;
      targetTerm: Term;
      totalStudents: number;
    },
    executor: Executor = this.db,
  ): Promise<number> {
    const [row] = await executor
      .insert(reviewCardBatches)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        sourceType: data.sourceType,
        sourceRefId: data.sourceRefId ?? null,
        referenceTerm: data.referenceTerm,
        targetTerm: data.targetTerm,
        totalStudents: data.totalStudents,
      })
      .returning();
    if (!row) throw new Error('Failed to create review card batch');
    return row.id;
  }

  async upsertDraftCard(
    scope: OwnerScope,
    data: {
      existingId?: number;
      studentId: number;
      batchId: number | null;
      referenceTerm: Term;
      targetTerm: Term;
      startDate: string;
      endDate: string;
      effectiveStudyDays: number;
      totalWeeklyMinutes: number;
      availabilitySlots: AvailabilitySlot[];
      subjects: Array<{
        subjectCode: string;
        coefficient: number;
        referenceMark: number;
        weaknessScore: number;
        weight: number;
        percentage: number;
        allocatedMinutes: number;
        insufficientTime: boolean;
      }>;
      slots: Array<{
        dayOfWeek: number;
        startTime: string;
        endTime: string;
        subjectCode: string;
        durationMinutes: number;
        taskType: ReviewTaskType;
      }>;
    },
    executor: Executor,
  ): Promise<number> {
    let cardId: number;

    if (data.existingId !== undefined) {
      const updated = await executor
        .update(reviewCards)
        .set({
          batchId: data.batchId,
          referenceTerm: data.referenceTerm,
          startDate: data.startDate,
          endDate: data.endDate,
          effectiveStudyDays: data.effectiveStudyDays,
          totalWeeklyMinutes: data.totalWeeklyMinutes,
          availabilitySlots: data.availabilitySlots,
          status: 'DRAFT',
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(reviewCards.id, data.existingId),
            ownedBy(reviewCards, scope),
            eq(reviewCards.status, 'DRAFT'),
          ),
        )
        .returning();

      if (updated.length === 0) {
        throw new AppError(ErrorCode.REVIEW_CARD_LOCKED);
      }

      await executor
        .delete(reviewCardSubjects)
        .where(eq(reviewCardSubjects.reviewCardId, data.existingId));
      await executor
        .delete(reviewCardSlots)
        .where(eq(reviewCardSlots.reviewCardId, data.existingId));
      cardId = data.existingId;
    } else {
      const [inserted] = await executor
        .insert(reviewCards)
        .values({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          studentId: data.studentId,
          batchId: data.batchId,
          referenceTerm: data.referenceTerm,
          targetTerm: data.targetTerm,
          startDate: data.startDate,
          endDate: data.endDate,
          effectiveStudyDays: data.effectiveStudyDays,
          totalWeeklyMinutes: data.totalWeeklyMinutes,
          availabilitySlots: data.availabilitySlots,
          status: 'DRAFT',
        })
        .returning();
      if (!inserted) throw new Error('Failed to insert review card');
      cardId = inserted.id;
    }

    if (data.subjects.length > 0) {
      await executor.insert(reviewCardSubjects).values(
        data.subjects.map((s) => ({
          reviewCardId: cardId,
          subjectCode: s.subjectCode,
          coefficient: s.coefficient,
          referenceMark: s.referenceMark.toFixed(2),
          weaknessScore: s.weaknessScore.toFixed(4),
          weight: s.weight.toFixed(4),
          percentage: s.percentage.toFixed(4),
          allocatedMinutes: s.allocatedMinutes,
          insufficientTime: s.insufficientTime,
        })),
      );
    }

    if (data.slots.length > 0) {
      await executor.insert(reviewCardSlots).values(
        data.slots.map((sl) => ({
          reviewCardId: cardId,
          dayOfWeek: sl.dayOfWeek,
          startTime: sl.startTime,
          endTime: sl.endTime,
          subjectCode: sl.subjectCode,
          durationMinutes: sl.durationMinutes,
          taskType: sl.taskType,
        })),
      );
    }

    return cardId;
  }

  async listCards(
    scope: OwnerScope,
    filter: { targetTerm?: Term; classId?: number; batchId?: number },
  ) {
    const conditions = [ownedBy(reviewCards, scope)];
    if (filter.targetTerm) conditions.push(eq(reviewCards.targetTerm, filter.targetTerm));
    if (filter.batchId) conditions.push(eq(reviewCards.batchId, filter.batchId));
    if (filter.classId) conditions.push(eq(classes.id, filter.classId));

    return this.db
      .select({
        id: reviewCards.id,
        studentId: reviewCards.studentId,
        studentNameAr: students.fullName,
        classId: classes.id,
        classNameAr: classes.code,
        batchId: reviewCards.batchId,
        referenceTerm: reviewCards.referenceTerm,
        targetTerm: reviewCards.targetTerm,
        startDate: reviewCards.startDate,
        endDate: reviewCards.endDate,
        effectiveStudyDays: reviewCards.effectiveStudyDays,
        totalWeeklyMinutes: reviewCards.totalWeeklyMinutes,
        status: reviewCards.status,
        createdAt: reviewCards.createdAt,
      })
      .from(reviewCards)
      .innerJoin(students, eq(students.id, reviewCards.studentId))
      .innerJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(...conditions))
      .orderBy(desc(reviewCards.createdAt));
  }

  async findCardById(scope: OwnerScope, cardId: number) {
    const [card] = await this.db
      .select({
        id: reviewCards.id,
        studentId: reviewCards.studentId,
        studentNameAr: students.fullName,
        classId: classes.id,
        classNameAr: classes.code,
        batchId: reviewCards.batchId,
        referenceTerm: reviewCards.referenceTerm,
        targetTerm: reviewCards.targetTerm,
        startDate: reviewCards.startDate,
        endDate: reviewCards.endDate,
        effectiveStudyDays: reviewCards.effectiveStudyDays,
        totalWeeklyMinutes: reviewCards.totalWeeklyMinutes,
        availabilitySlots: reviewCards.availabilitySlots,
        status: reviewCards.status,
        createdAt: reviewCards.createdAt,
      })
      .from(reviewCards)
      .innerJoin(students, eq(students.id, reviewCards.studentId))
      .innerJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(eq(reviewCards.id, cardId), ownedBy(reviewCards, scope)))
      .limit(1);

    if (!card) return null;

    const subjectRows = await this.db
      .select({
        id: reviewCardSubjects.id,
        subjectCode: reviewCardSubjects.subjectCode,
        subjectNameAr: subjects.nameAr,
        coefficient: reviewCardSubjects.coefficient,
        referenceMark: reviewCardSubjects.referenceMark,
        weaknessScore: reviewCardSubjects.weaknessScore,
        weight: reviewCardSubjects.weight,
        percentage: reviewCardSubjects.percentage,
        allocatedMinutes: reviewCardSubjects.allocatedMinutes,
        insufficientTime: reviewCardSubjects.insufficientTime,
      })
      .from(reviewCardSubjects)
      .innerJoin(subjects, eq(subjects.code, reviewCardSubjects.subjectCode))
      .where(eq(reviewCardSubjects.reviewCardId, cardId));

    const slotRows = await this.db
      .select({
        id: reviewCardSlots.id,
        dayOfWeek: reviewCardSlots.dayOfWeek,
        startTime: reviewCardSlots.startTime,
        endTime: reviewCardSlots.endTime,
        subjectCode: reviewCardSlots.subjectCode,
        subjectNameAr: subjects.nameAr,
        durationMinutes: reviewCardSlots.durationMinutes,
        taskType: reviewCardSlots.taskType,
      })
      .from(reviewCardSlots)
      .innerJoin(subjects, eq(subjects.code, reviewCardSlots.subjectCode))
      .where(eq(reviewCardSlots.reviewCardId, cardId));

    return { card, subjects: subjectRows, slots: slotRows };
  }

  async replaceCardSlots(
    scope: OwnerScope,
    cardId: number,
    slots: Array<{
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      subjectCode: string;
      durationMinutes: number;
      taskType: ReviewTaskType;
    }>,
    executor: Executor = this.db,
  ): Promise<void> {
    const [existing] = await executor
      .select({ id: reviewCards.id, status: reviewCards.status })
      .from(reviewCards)
      .where(and(eq(reviewCards.id, cardId), ownedBy(reviewCards, scope)))
      .limit(1);

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    if (existing.status === 'DELIVERED') {
      throw new AppError(ErrorCode.REVIEW_CARD_LOCKED);
    }

    await executor
      .delete(reviewCardSlots)
      .where(eq(reviewCardSlots.reviewCardId, cardId));

    if (slots.length > 0) {
      await executor.insert(reviewCardSlots).values(
        slots.map((s) => ({
          reviewCardId: cardId,
          ...s,
        })),
      );
    }

    await executor
      .update(reviewCards)
      .set({ updatedAt: new Date() })
      .where(and(eq(reviewCards.id, cardId), ownedBy(reviewCards, scope)));
  }

  async findValidSubjectCodes(codes: string[]): Promise<Set<string>> {
    if (codes.length === 0) return new Set();
    const rows = await this.db
      .select({ code: subjects.code })
      .from(subjects)
      .where(inArray(subjects.code, codes));
    return new Set(rows.map((r) => r.code));
  }

  async findCardsByIds(scope: OwnerScope, cardIds: number[]) {
    if (cardIds.length === 0) return [];
    const cards = await this.db
      .select({
        id: reviewCards.id,
        studentId: reviewCards.studentId,
        studentNameAr: students.fullName,
        classId: classes.id,
        classNameAr: classes.code,
        batchId: reviewCards.batchId,
        referenceTerm: reviewCards.referenceTerm,
        targetTerm: reviewCards.targetTerm,
        startDate: reviewCards.startDate,
        endDate: reviewCards.endDate,
        effectiveStudyDays: reviewCards.effectiveStudyDays,
        totalWeeklyMinutes: reviewCards.totalWeeklyMinutes,
        availabilitySlots: reviewCards.availabilitySlots,
        status: reviewCards.status,
        createdAt: reviewCards.createdAt,
      })
      .from(reviewCards)
      .innerJoin(students, eq(students.id, reviewCards.studentId))
      .innerJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
      )
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(ownedBy(reviewCards, scope), inArray(reviewCards.id, cardIds)));

    const foundIds = cards.map((c) => c.id);
    if (foundIds.length === 0) return [];

    const [subjectRows, slotRows] = await Promise.all([
      this.db
        .select({
          reviewCardId: reviewCardSubjects.reviewCardId,
          id: reviewCardSubjects.id,
          subjectCode: reviewCardSubjects.subjectCode,
          subjectNameAr: subjects.nameAr,
          coefficient: reviewCardSubjects.coefficient,
          referenceMark: reviewCardSubjects.referenceMark,
          weaknessScore: reviewCardSubjects.weaknessScore,
          weight: reviewCardSubjects.weight,
          percentage: reviewCardSubjects.percentage,
          allocatedMinutes: reviewCardSubjects.allocatedMinutes,
          insufficientTime: reviewCardSubjects.insufficientTime,
        })
        .from(reviewCardSubjects)
        .innerJoin(subjects, eq(subjects.code, reviewCardSubjects.subjectCode))
        .where(inArray(reviewCardSubjects.reviewCardId, foundIds)),
      this.db
        .select({
          reviewCardId: reviewCardSlots.reviewCardId,
          id: reviewCardSlots.id,
          dayOfWeek: reviewCardSlots.dayOfWeek,
          startTime: reviewCardSlots.startTime,
          endTime: reviewCardSlots.endTime,
          subjectCode: reviewCardSlots.subjectCode,
          subjectNameAr: subjects.nameAr,
          durationMinutes: reviewCardSlots.durationMinutes,
          taskType: reviewCardSlots.taskType,
        })
        .from(reviewCardSlots)
        .innerJoin(subjects, eq(subjects.code, reviewCardSlots.subjectCode))
        .where(inArray(reviewCardSlots.reviewCardId, foundIds)),
    ]);

    return cards.map((card) => ({
      card,
      subjects: subjectRows.filter((s) => s.reviewCardId === card.id),
      slots: slotRows.filter((sl) => sl.reviewCardId === card.id),
    }));
  }

  async updateCardStatus(
    scope: OwnerScope,
    cardId: number,
    status: ReviewCardStatus,
  ): Promise<boolean> {
    const updated = await this.db
      .update(reviewCards)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(reviewCards.id, cardId), ownedBy(reviewCards, scope)))
      .returning();
    return updated.length > 0;
  }

  async listSubjectRowsByCardIds(scope: OwnerScope, cardIds: number[]) {
    if (cardIds.length === 0) return [];
    return this.db
      .select({
        reviewCardId: reviewCardSubjects.reviewCardId,
        subjectCode: reviewCardSubjects.subjectCode,
        subjectNameAr: subjects.nameAr,
        referenceMark: reviewCardSubjects.referenceMark,
        weight: reviewCardSubjects.weight,
        allocatedMinutes: reviewCardSubjects.allocatedMinutes,
        insufficientTime: reviewCardSubjects.insufficientTime,
      })
      .from(reviewCardSubjects)
      .innerJoin(reviewCards, eq(reviewCards.id, reviewCardSubjects.reviewCardId))
      .innerJoin(subjects, eq(subjects.code, reviewCardSubjects.subjectCode))
      .where(and(ownedBy(reviewCards, scope), inArray(reviewCardSubjects.reviewCardId, cardIds)));
  }

  async listSlotRowsByCardIds(scope: OwnerScope, cardIds: number[]) {
    if (cardIds.length === 0) return [];
    return this.db
      .select({
        reviewCardId: reviewCardSlots.reviewCardId,
      })
      .from(reviewCardSlots)
      .innerJoin(reviewCards, eq(reviewCards.id, reviewCardSlots.reviewCardId))
      .where(and(ownedBy(reviewCards, scope), inArray(reviewCardSlots.reviewCardId, cardIds)));
  }

  async approveAllDraftsForTerm(scope: OwnerScope, targetTerm: Term): Promise<number> {
    const updated = await this.db
      .update(reviewCards)
      .set({ status: 'FINALIZED', updatedAt: new Date() })
      .where(
        and(
          ownedBy(reviewCards, scope),
          eq(reviewCards.targetTerm, targetTerm),
          eq(reviewCards.status, 'DRAFT'),
        ),
      )
      .returning();
    return updated.length;
  }

  async listCardIdsByTerm(scope: OwnerScope, targetTerm: Term): Promise<number[]> {
    const rows = await this.db
      .select({ id: reviewCards.id })
      .from(reviewCards)
      .where(and(ownedBy(reviewCards, scope), eq(reviewCards.targetTerm, targetTerm)))
      .orderBy(reviewCards.id);
    return rows.map((r) => r.id);
  }

  async listCardIdsByBatch(scope: OwnerScope, batchId: number): Promise<number[]> {
    const rows = await this.db
      .select({ id: reviewCards.id })
      .from(reviewCards)
      .where(and(ownedBy(reviewCards, scope), eq(reviewCards.batchId, batchId)));
    return rows.map((r) => r.id);
  }
}
