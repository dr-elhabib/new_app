import { Injectable } from '@nestjs/common';
import {
  AppError,
  type AvailabilityPresetView,
  countEffectiveStudyDays,
  type CreateAvailabilityPresetInput,
  ErrorCode,
  type ReviewCardReadinessView,
  type ReviewCardSettings,
  Term,
  todayInAlgiers,
  type UpdateReviewCardSettingsInput,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { UnitOfWork } from '../db/unit-of-work';
import { ReviewCardsRepository } from './review-cards.repository';

function defaultReferenceTerm(targetTerm: Term): Term {
  if (targetTerm === Term.T3) return Term.T2;
  return Term.T1;
}

function addDaysIso(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  const ms = Date.UTC(parts[0] ?? 2026, (parts[1] ?? 1) - 1, parts[2] ?? 1) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

@Injectable()
export class ReviewCardsSettingsService {
  constructor(
    private readonly repo: ReviewCardsRepository,
    private readonly uow: UnitOfWork,
  ) {}

  getSettings(scope: OwnerScope): Promise<ReviewCardSettings> {
    return this.repo.findOrCreateSettings(scope);
  }

  updateSettings(
    scope: OwnerScope,
    patch: UpdateReviewCardSettingsInput,
  ): Promise<ReviewCardSettings> {
    return this.repo.updateSettings(scope, patch);
  }

  listPresets(scope: OwnerScope): Promise<AvailabilityPresetView[]> {
    return this.repo.listPresets(scope);
  }

  createPreset(
    scope: OwnerScope,
    input: CreateAvailabilityPresetInput,
  ): Promise<AvailabilityPresetView> {
    return this.uow.execute((tx) => this.repo.createPreset(scope, input, tx));
  }

  async deletePreset(scope: OwnerScope, presetId: number): Promise<{ deleted: true }> {
    const ok = await this.repo.deletePreset(scope, presetId);
    if (!ok) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return { deleted: true };
  }

  async checkReadiness(
    scope: OwnerScope,
    targetTerm: Term,
    referenceTerm?: Term,
  ): Promise<ReviewCardReadinessView> {
    const refTerm = referenceTerm ?? defaultReferenceTerm(targetTerm);
    const [settings, termData, gradeCounts] = await Promise.all([
      this.repo.findOrCreateSettings(scope),
      this.repo.findTermExamAndHolidays(scope, targetTerm),
      this.repo.countStudentsWithReferenceGrades(scope, refTerm),
    ]);

    const warnings: string[] = [];
    const missingExamDate = termData.examStartsOn === null;
    let daysUntilExam: number | null = null;
    let effectiveStudyDays: number | null = null;
    let holidayDays = 0;
    let insufficientDays = false;

    if (missingExamDate) {
      warnings.push('لم يتم تحديد تاريخ بداية الامتحانات لهذا الفصل في إعدادات السنة الدراسية');
    } else if (termData.examStartsOn) {
      const todayIso = todayInAlgiers();
      const endDateIso = addDaysIso(termData.examStartsOn, -1);
      const counts = countEffectiveStudyDays(todayIso, endDateIso, termData.holidays);
      daysUntilExam = counts.totalDays;
      effectiveStudyDays = counts.effectiveDays;
      holidayDays = counts.holidayDays;
      if (daysUntilExam < settings.minDaysBeforeExam) {
        insufficientDays = true;
        warnings.push(
          `المدة المتبقية (${daysUntilExam} يوماً) أقل من الحد الأدنى المطلوب (${settings.minDaysBeforeExam} يوماً)`,
        );
      }
    }

    if (gradeCounts.withGrades === 0) {
      warnings.push('لا توجد علامات مرجعية متوفرة للتلاميذ في الفصل المرجعي');
    } else if (gradeCounts.withoutGrades > 0) {
      warnings.push(`${gradeCounts.withoutGrades} تلميذاً بدون علامات في الفصل المرجعي`);
    }

    const ready = !missingExamDate && !insufficientDays && gradeCounts.withGrades > 0;

    return {
      ready,
      targetTerm,
      referenceTerm: refTerm,
      examStartsOn: termData.examStartsOn,
      daysUntilExam,
      effectiveStudyDays,
      holidayDays,
      minDaysBeforeExam: settings.minDaysBeforeExam,
      missingExamDate,
      insufficientDays,
      studentsWithGradesCount: gradeCounts.withGrades,
      studentsWithoutGradesCount: gradeCounts.withoutGrades,
      warnings,
    };
  }
}
