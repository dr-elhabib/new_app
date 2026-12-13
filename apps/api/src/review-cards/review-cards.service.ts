import { Injectable } from '@nestjs/common';
import {
  allocateSubjectMinutes,
  AppError,
  type AvailabilitySlot,
  type BatchGenerationResultView,
  computeStudentImpact,
  countEffectiveStudyDays,
  ErrorCode,
  type GenerateBatchReviewCardsInput,
  type GenerateReviewCardInput,
  type ReviewCardImpactView,
  ReviewCardStatus,
  type ReviewCardSummaryView,
  type ReviewCardView,
  scheduleWeeklySlots,
  type StudentImpactRowView,
  Term,
  timeToMinutes,
  todayInAlgiers,
  type UpdateReviewCardSlotsInput,
} from '@oriachad/shared';
import { assertClassesOwned, assertStudentsOwned } from '../access/owned-ids';
import type { OwnerScope } from '../access/scope';
import { UnitOfWork } from '../db/unit-of-work';
import { TypstService } from '../typst/typst.service';
import { ReviewCardsRepository } from './review-cards.repository';

function addDaysIso(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  const ms = Date.UTC(parts[0] ?? 2026, (parts[1] ?? 1) - 1, parts[2] ?? 1) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function sumSlotMinutes(slots: AvailabilitySlot[]): number {
  return slots.reduce((sum, s) => sum + (timeToMinutes(s.endTime) - timeToMinutes(s.startTime)), 0);
}

@Injectable()
export class ReviewCardsService {
  constructor(
    private readonly repo: ReviewCardsRepository,
    private readonly uow: UnitOfWork,
    private readonly typst: TypstService,
  ) {}

  private async resolveAvailabilitySlots(
    scope: OwnerScope,
    presetId?: number,
    availabilitySlots?: AvailabilitySlot[],
  ): Promise<AvailabilitySlot[]> {
    if (availabilitySlots && availabilitySlots.length > 0) {
      return availabilitySlots;
    }
    if (presetId !== undefined) {
      const preset = await this.repo.findPresetById(scope, presetId);
      if (!preset) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return preset.slots;
    }
    throw new AppError(ErrorCode.VALIDATION);
  }

  async listCards(
    scope: OwnerScope,
    filter: { targetTerm?: Term; classId?: number; batchId?: number },
  ): Promise<ReviewCardSummaryView[]> {
    const rows = await this.repo.listCards(scope, filter);
    const cardIds = rows.map((r) => r.id);
    const [subjectRows, slotRows] = await Promise.all([
      this.repo.listSubjectRowsByCardIds(scope, cardIds),
      this.repo.listSlotRowsByCardIds(scope, cardIds),
    ]);

    const insufficientMap = new Map<number, number>();
    const topSubjectMap = new Map<
      number,
      { nameAr: string; mark: number | null; weight: number }
    >();
    for (const sr of subjectRows) {
      if (sr.insufficientTime) {
        insufficientMap.set(sr.reviewCardId, (insufficientMap.get(sr.reviewCardId) ?? 0) + 1);
      }
      const w = Number(sr.weight);
      const prev = topSubjectMap.get(sr.reviewCardId);
      if (!prev || w > prev.weight) {
        topSubjectMap.set(sr.reviewCardId, {
          nameAr: sr.subjectNameAr,
          mark: sr.referenceMark !== null ? Number(sr.referenceMark) : null,
          weight: w,
        });
      }
    }

    const slotsCountMap = new Map<number, number>();
    for (const sl of slotRows) {
      slotsCountMap.set(sl.reviewCardId, (slotsCountMap.get(sl.reviewCardId) ?? 0) + 1);
    }

    return rows.map((r) => {
      const top = topSubjectMap.get(r.id);
      return {
        id: r.id,
        studentId: r.studentId,
        studentNameAr: r.studentNameAr,
        classId: r.classId,
        classNameAr: r.classNameAr,
        batchId: r.batchId,
        referenceTerm: r.referenceTerm as Term,
        targetTerm: r.targetTerm as Term,
        startDate: r.startDate,
        endDate: r.endDate,
        effectiveStudyDays: r.effectiveStudyDays,
        totalWeeklyMinutes: r.totalWeeklyMinutes,
        status: r.status,
        insufficientSubjectsCount: insufficientMap.get(r.id) ?? 0,
        slotsCount: slotsCountMap.get(r.id) ?? 0,
        topSubjectNameAr: top?.nameAr ?? null,
        topSubjectMark: top?.mark ?? null,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }

  private mapCardToView(
    data: NonNullable<Awaited<ReturnType<ReviewCardsRepository['findCardById']>>>,
  ): ReviewCardView {
    const { card, subjects, slots } = data;
    const insufficientSubjectsCount = subjects.filter((s) => s.insufficientTime).length;
    const topSubj = [...subjects].sort((a, b) => Number(b.weight) - Number(a.weight))[0];

    return {
      id: card.id,
      studentId: card.studentId,
      studentNameAr: card.studentNameAr,
      classId: card.classId,
      classNameAr: card.classNameAr,
      batchId: card.batchId,
      referenceTerm: card.referenceTerm as Term,
      targetTerm: card.targetTerm as Term,
      startDate: card.startDate,
      endDate: card.endDate,
      effectiveStudyDays: card.effectiveStudyDays,
      totalWeeklyMinutes: card.totalWeeklyMinutes,
      status: card.status,
      insufficientSubjectsCount,
      slotsCount: slots.length,
      topSubjectNameAr: topSubj?.subjectNameAr ?? null,
      topSubjectMark:
        topSubj && topSubj.referenceMark !== null ? Number(topSubj.referenceMark) : null,
      createdAt: card.createdAt.toISOString(),
      availabilitySlots: card.availabilitySlots,
      subjects: subjects.map((s) => ({
        id: s.id,
        subjectCode: s.subjectCode,
        subjectNameAr: s.subjectNameAr,
        coefficient: s.coefficient,
        referenceMark: s.referenceMark !== null ? Number(s.referenceMark) : null,
        weaknessScore: Number(s.weaknessScore),
        weight: Number(s.weight),
        percentage: Number(s.percentage),
        allocatedMinutes: s.allocatedMinutes,
        insufficientTime: s.insufficientTime,
      })),
      slots: slots.map((sl) => ({
        id: sl.id,
        dayOfWeek: sl.dayOfWeek,
        startTime: sl.startTime,
        endTime: sl.endTime,
        subjectCode: sl.subjectCode,
        subjectNameAr: sl.subjectNameAr,
        durationMinutes: sl.durationMinutes,
        taskType: sl.taskType,
      })),
    };
  }

  async getCard(scope: OwnerScope, cardId: number): Promise<ReviewCardView> {
    const data = await this.repo.findCardById(scope, cardId);
    if (!data) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return this.mapCardToView(data);
  }

  async generateSingle(
    scope: OwnerScope,
    dto: GenerateReviewCardInput,
  ): Promise<ReviewCardView> {
    await assertStudentsOwned(this.uow.db, scope.adviserId, [dto.studentId]);
    const slots = await this.resolveAvailabilitySlots(
      scope,
      dto.presetId,
      dto.availabilitySlots,
    );
    const totalWeeklyMinutes = sumSlotMinutes(slots);
    if (totalWeeklyMinutes <= 0) {
      throw new AppError(ErrorCode.VALIDATION);
    }

    const [settings, termData, enrolledList] = await Promise.all([
      this.repo.findOrCreateSettings(scope),
      this.repo.findTermExamAndHolidays(scope, dto.targetTerm),
      this.repo.listActiveStudentsForGeneration(scope, { studentIds: [dto.studentId] }),
    ]);

    const student = enrolledList[0];
    if (!student) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    if (!termData.examStartsOn) {
      throw new AppError(ErrorCode.REVIEW_CARD_MISSING_EXAM_DATE);
    }

    const todayIso = todayInAlgiers();
    const endDateIso = addDaysIso(termData.examStartsOn, -1);
    const studyDays = countEffectiveStudyDays(todayIso, endDateIso, termData.holidays);
    if (studyDays.totalDays < settings.minDaysBeforeExam) {
      throw new AppError(ErrorCode.REVIEW_CARD_INSUFFICIENT_DAYS);
    }

    const [currRows, gradeRows] = await Promise.all([
      this.repo.listCurriculumForLevelStream(student.levelId, student.streamId),
      this.repo.listStudentGradesForTerm(scope, [dto.studentId], dto.referenceTerm),
    ]);

    const gradeMap = new Map(gradeRows.map((g) => [g.subjectCode, g]));
    const allocation = allocateSubjectMinutes({
      subjects: currRows.map((c) => {
        const g = gradeMap.get(c.subjectCode);
        return {
          subjectCode: c.subjectCode,
          coefficient: c.coefficient,
          mark: g?.mark !== undefined && g.mark !== null ? Number(g.mark) : null,
          isAbsent: g?.isAbsent ?? false,
        };
      }),
      totalWeeklyMinutes,
      settings,
    });

    if (!allocation.ok) {
      throw new AppError(ErrorCode.REVIEW_CARD_NO_ELIGIBLE_SUBJECTS);
    }

    const unitBySubject: Record<string, number> = {};
    for (const s of allocation.subjects) {
      unitBySubject[s.subjectCode] = s.unitMinutes;
    }

    const scheduledSlots = scheduleWeeklySlots({
      allocations: allocation.subjects.map((s) => ({
        subjectCode: s.subjectCode,
        coefficient: s.coefficient,
        weaknessScore: s.weaknessScore,
        allocatedMinutes: s.allocatedMinutes,
      })),
      availabilitySlots: slots,
      unitMinutesBySubject: unitBySubject,
    });

    const cardId = await this.uow.execute(async (tx) => {
      const existing = await this.repo.findExistingCardByStudentTerm(
        scope,
        dto.studentId,
        dto.targetTerm,
        tx,
      );
      if (existing && existing.status !== ReviewCardStatus.DRAFT) {
        throw new AppError(ErrorCode.REVIEW_CARD_LOCKED);
      }

      return this.repo.upsertDraftCard(
        scope,
        {
          existingId: existing?.id,
          studentId: dto.studentId,
          batchId: null,
          referenceTerm: dto.referenceTerm,
          targetTerm: dto.targetTerm,
          startDate: todayIso,
          endDate: endDateIso,
          effectiveStudyDays: studyDays.effectiveDays,
          totalWeeklyMinutes,
          availabilitySlots: slots,
          subjects: allocation.subjects,
          slots: scheduledSlots,
        },
        tx,
      );
    });

    return this.getCard(scope, cardId);
  }

  async generateBatch(
    scope: OwnerScope,
    dto: GenerateBatchReviewCardsInput,
  ): Promise<BatchGenerationResultView> {
    if (dto.classId !== undefined) {
      await assertClassesOwned(this.uow.db, scope.adviserId, [dto.classId]);
    }
    if (dto.studentIds && dto.studentIds.length > 0) {
      await assertStudentsOwned(this.uow.db, scope.adviserId, dto.studentIds);
    }

    const slots = await this.resolveAvailabilitySlots(
      scope,
      dto.presetId,
      dto.availabilitySlots,
    );
    const totalWeeklyMinutes = sumSlotMinutes(slots);
    if (totalWeeklyMinutes <= 0) {
      throw new AppError(ErrorCode.VALIDATION);
    }

    const [settings, termData, enrolledList] = await Promise.all([
      this.repo.findOrCreateSettings(scope),
      this.repo.findTermExamAndHolidays(scope, dto.targetTerm),
      this.repo.listActiveStudentsForGeneration(scope, {
        classId: dto.classId,
        studentIds: dto.studentIds,
      }),
    ]);

    if (!termData.examStartsOn) {
      throw new AppError(ErrorCode.REVIEW_CARD_MISSING_EXAM_DATE);
    }

    const todayIso = todayInAlgiers();
    const endDateIso = addDaysIso(termData.examStartsOn, -1);
    const studyDays = countEffectiveStudyDays(todayIso, endDateIso, termData.holidays);
    if (studyDays.totalDays < settings.minDaysBeforeExam) {
      throw new AppError(ErrorCode.REVIEW_CARD_INSUFFICIENT_DAYS);
    }

    const studentIds = enrolledList.map((s) => s.studentId);
    const gradeRows = await this.repo.listStudentGradesForTerm(scope, studentIds, dto.referenceTerm);
    const gradesByStudent = new Map<number, typeof gradeRows>();
    for (const g of gradeRows) {
      const list = gradesByStudent.get(g.studentId) ?? [];
      list.push(g);
      gradesByStudent.set(g.studentId, list);
    }

    const currCache = new Map<
      string,
      Awaited<ReturnType<ReviewCardsRepository['listCurriculumForLevelStream']>>
    >();
    for (const student of enrolledList) {
      const key = `${student.levelId}:${student.streamId ?? 'null'}`;
      if (!currCache.has(key)) {
        currCache.set(
          key,
          await this.repo.listCurriculumForLevelStream(student.levelId, student.streamId),
        );
      }
    }

    let generatedCount = 0;
    let skippedFinalizedCount = 0;
    let skippedNoGradesCount = 0;
    const cardIds: number[] = [];

    const batchId = await this.uow.execute(async (tx) => {
      const bId = await this.repo.createBatch(
        scope,
        {
          sourceType: dto.sourceType,
          sourceRefId: dto.sourceRefId,
          referenceTerm: dto.referenceTerm,
          targetTerm: dto.targetTerm,
          totalStudents: enrolledList.length,
        },
        tx,
      );

      for (const student of enrolledList) {
        const existing = await this.repo.findExistingCardByStudentTerm(
          scope,
          student.studentId,
          dto.targetTerm,
          tx,
        );
        if (existing && existing.status !== ReviewCardStatus.DRAFT) {
          skippedFinalizedCount++;
          continue;
        }

        const key = `${student.levelId}:${student.streamId ?? 'null'}`;
        const currRows = currCache.get(key) ?? [];

        const sGrades = gradesByStudent.get(student.studentId) ?? [];
        const gradeMap = new Map(sGrades.map((g) => [g.subjectCode, g]));
        const allocation = allocateSubjectMinutes({
          subjects: currRows.map((c) => {
            const g = gradeMap.get(c.subjectCode);
            return {
              subjectCode: c.subjectCode,
              coefficient: c.coefficient,
              mark: g?.mark !== undefined && g.mark !== null ? Number(g.mark) : null,
              isAbsent: g?.isAbsent ?? false,
            };
          }),
          totalWeeklyMinutes,
          settings,
        });

        if (!allocation.ok) {
          skippedNoGradesCount++;
          continue;
        }

        const unitBySubject: Record<string, number> = {};
        for (const s of allocation.subjects) {
          unitBySubject[s.subjectCode] = s.unitMinutes;
        }

        const scheduledSlots = scheduleWeeklySlots({
          allocations: allocation.subjects.map((s) => ({
            subjectCode: s.subjectCode,
            coefficient: s.coefficient,
            weaknessScore: s.weaknessScore,
            allocatedMinutes: s.allocatedMinutes,
          })),
          availabilitySlots: slots,
          unitMinutesBySubject: unitBySubject,
        });

        const cardId = await this.repo.upsertDraftCard(
          scope,
          {
            existingId: existing?.id,
            studentId: student.studentId,
            batchId: bId,
            referenceTerm: dto.referenceTerm,
            targetTerm: dto.targetTerm,
            startDate: todayIso,
            endDate: endDateIso,
            effectiveStudyDays: studyDays.effectiveDays,
            totalWeeklyMinutes,
            availabilitySlots: slots,
            subjects: allocation.subjects,
            slots: scheduledSlots,
          },
          tx,
        );

        cardIds.push(cardId);
        generatedCount++;
      }

      return bId;
    });

    return {
      batchId,
      generatedCount,
      skippedFinalizedCount,
      skippedNoGradesCount,
      cardIds,
    };
  }

  async updateSlots(
    scope: OwnerScope,
    cardId: number,
    dto: UpdateReviewCardSlotsInput,
  ): Promise<ReviewCardView> {
    const requestedCodes = [...new Set(dto.slots.map((s) => s.subjectCode))];
    const validCodes = await this.repo.findValidSubjectCodes(requestedCodes);
    for (const code of requestedCodes) {
      if (!validCodes.has(code)) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'slots' });
      }
    }

    const formatted = dto.slots.map((s) => ({
      dayOfWeek: s.dayOfWeek,
      startTime: s.startTime,
      endTime: s.endTime,
      subjectCode: s.subjectCode,
      durationMinutes: timeToMinutes(s.endTime) - timeToMinutes(s.startTime),
      taskType: s.taskType,
    }));

    await this.uow.execute(async (tx) => {
      await this.repo.replaceCardSlots(scope, cardId, formatted, tx);
    });

    return this.getCard(scope, cardId);
  }

  async updateStatus(
    scope: OwnerScope,
    cardId: number,
    status: ReviewCardStatus,
  ): Promise<ReviewCardView> {
    const ok = await this.repo.updateCardStatus(scope, cardId, status);
    if (!ok) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return this.getCard(scope, cardId);
  }

  async getImpact(scope: OwnerScope, targetTerm: Term): Promise<ReviewCardImpactView> {
    const allCards = await this.repo.listCards(scope, { targetTerm });
    const cards = allCards.filter((c) => c.status !== ReviewCardStatus.DRAFT);
    if (cards.length === 0) {
      return {
        targetTerm,
        totalCards: 0,
        evaluatedCount: 0,
        improvedCount: 0,
        meanAverageDelta: null,
        students: [],
      };
    }

    const cardIds = cards.map((c) => c.id);
    const studentIds = [...new Set(cards.map((c) => c.studentId))];
    const distinctRefTerms = [...new Set(cards.map((c) => c.referenceTerm as Term))];

    const [subjectRows, targetAvgs, targetGrades, ...refAvgGroups] = await Promise.all([
      this.repo.listSubjectRowsByCardIds(scope, cardIds),
      this.repo.listTermAveragesForStudents(scope, studentIds, targetTerm),
      this.repo.listStudentGradesForTerm(scope, studentIds, targetTerm),
      ...distinctRefTerms.map((rt) =>
        this.repo
          .listTermAveragesForStudents(scope, studentIds, rt)
          .then((rows) => ({ term: rt, rows })),
      ),
    ]);

    const refAvgByTermStudent = new Map<string, number>();
    for (const grp of refAvgGroups) {
      for (const row of grp.rows) {
        refAvgByTermStudent.set(`${grp.term}:${row.studentId}`, Number(row.average));
      }
    }

    const targetAvgMap = new Map(targetAvgs.map((a) => [a.studentId, Number(a.average)]));
    const targetGradeMap = new Map<string, number>();
    for (const g of targetGrades) {
      if (!g.isAbsent && g.mark !== null) {
        targetGradeMap.set(`${g.studentId}:${g.subjectCode}`, Number(g.mark));
      }
    }

    const subjectsByCard = new Map<number, typeof subjectRows>();
    for (const s of subjectRows) {
      const list = subjectsByCard.get(s.reviewCardId) ?? [];
      list.push(s);
      subjectsByCard.set(s.reviewCardId, list);
    }

    let evaluatedCount = 0;
    let improvedCount = 0;
    let deltaSum = 0;

    const studentRows: StudentImpactRowView[] = cards.map((c) => {
      const cardSubjects = subjectsByCard.get(c.id) ?? [];
      const res = computeStudentImpact({
        referenceAverage: refAvgByTermStudent.get(`${c.referenceTerm}:${c.studentId}`) ?? null,
        targetAverage: targetAvgMap.get(c.studentId) ?? null,
        subjects: cardSubjects.map((s) => ({
          subjectCode: s.subjectCode,
          allocatedMinutes: s.allocatedMinutes,
          referenceMark: s.referenceMark !== null ? Number(s.referenceMark) : null,
          targetMark: targetGradeMap.get(`${c.studentId}:${s.subjectCode}`) ?? null,
        })),
      });

      if (res.averageDelta !== null) {
        evaluatedCount++;
        deltaSum += res.averageDelta;
        if (res.improved) improvedCount++;
      }

      const nameMap = new Map(cardSubjects.map((s) => [s.subjectCode, s.subjectNameAr]));
      return {
        reviewCardId: c.id,
        studentId: c.studentId,
        studentNameAr: c.studentNameAr,
        classNameAr: c.classNameAr,
        status: c.status,
        referenceAverage: res.referenceAverage,
        targetAverage: res.targetAverage,
        averageDelta: res.averageDelta,
        improved: res.improved,
        subjects: res.subjects.map((s) => ({
          ...s,
          subjectNameAr: nameMap.get(s.subjectCode) ?? s.subjectCode,
        })),
      };
    });

    return {
      targetTerm,
      totalCards: cards.length,
      evaluatedCount,
      improvedCount,
      meanAverageDelta:
        evaluatedCount > 0 ? Math.round((deltaSum / evaluatedCount) * 100) / 100 : null,
      students: studentRows,
    };
  }

  async renderCardPdf(scope: OwnerScope, cardId: number): Promise<Buffer> {
    const card = await this.getCard(scope, cardId);
    const { bytes } = await this.typst.pdf(scope, {
      template: 'review-card',
      data: { cards: [card] },
      edits: {
        overrides: {},
        hidden: [],
      },
    });
    return bytes;
  }

  async approveAll(
    scope: OwnerScope,
    targetTerm: Term,
  ): Promise<{ updatedCount: number }> {
    const updatedCount = await this.repo.approveAllDraftsForTerm(scope, targetTerm);
    return { updatedCount };
  }

  async renderTermPdf(scope: OwnerScope, targetTerm: Term): Promise<Buffer> {
    const cardIds = await this.repo.listCardIdsByTerm(scope, targetTerm);
    if (cardIds.length === 0) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    const loaded = await this.repo.findCardsByIds(scope, cardIds);
    const cards = loaded.map((item) => this.mapCardToView(item));
    const { bytes } = await this.typst.pdf(scope, {
      template: 'review-card',
      data: { cards },
      edits: {
        overrides: {},
        hidden: [],
      },
    });
    return bytes;
  }

  async renderBatchPdf(scope: OwnerScope, batchId: number): Promise<Buffer> {
    const cardIds = await this.repo.listCardIdsByBatch(scope, batchId);
    if (cardIds.length === 0) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    const loaded = await this.repo.findCardsByIds(scope, cardIds);
    const cards = loaded.map((item) => this.mapCardToView(item));
    const { bytes } = await this.typst.pdf(scope, {
      template: 'review-card',
      data: { cards },
      edits: {
        overrides: {},
        hidden: [],
      },
    });
    return bytes;
  }
}
