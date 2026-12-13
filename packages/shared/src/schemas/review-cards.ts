import { z } from 'zod';
import { Term } from '../domain/enums';

export const ReviewCardStatus = {
  DRAFT: 'DRAFT',
  FINALIZED: 'FINALIZED',
  DELIVERED: 'DELIVERED',
} as const;

export type ReviewCardStatus = (typeof ReviewCardStatus)[keyof typeof ReviewCardStatus];

export const ReviewTaskType = {
  REVISION: 'REVISION',
  EXERCISES: 'EXERCISES',
  SUMMARY: 'SUMMARY',
} as const;

export type ReviewTaskType = (typeof ReviewTaskType)[keyof typeof ReviewTaskType];

const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'صيغة الوقت غير صالحة (HH:mm)');

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.split(':').map(Number);
  const h = parts[0] ?? 0;
  const m = parts[1] ?? 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const availabilitySlotSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
  })
  .refine((slot) => timeToMinutes(slot.endTime) > timeToMinutes(slot.startTime), {
    message: 'وقت النهاية يجب أن يكون بعد وقت البداية',
  });

export type AvailabilitySlot = z.infer<typeof availabilitySlotSchema>;

export function hasOverlappingSlots(
  slots: ReadonlyArray<{ dayOfWeek: number; startTime: string; endTime: string }>,
): boolean {
  const byDay = new Map<number, Array<{ start: number; end: number }>>();
  for (const s of slots) {
    const start = timeToMinutes(s.startTime);
    const end = timeToMinutes(s.endTime);
    const list = byDay.get(s.dayOfWeek) ?? [];
    list.push({ start, end });
    byDay.set(s.dayOfWeek, list);
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1];
      const curr = list[i];
      if (prev && curr && curr.start < prev.end) {
        return true;
      }
    }
  }
  return false;
}

export const availabilitySlotsSchema = z
  .array(availabilitySlotSchema)
  .min(1, 'يجب تحديد فترة فراغ واحدة على الأقل')
  .refine((slots) => !hasOverlappingSlots(slots), {
    message: 'توجد فترات زمنية متداخلة في نفس اليوم',
  });

export const reviewCardSettingsSchema = z.object({
  primaryMinMinutes: z.number().int().min(15).max(240),
  secondary1MinMinutes: z.number().int().min(15).max(240),
  secondary2MinMinutes: z.number().int().min(15).max(240),
  primaryCoeffThreshold: z.number().int().min(1).max(20),
  secondary1CoeffThreshold: z.number().int().min(1).max(20),
  minDaysBeforeExam: z.number().int().min(1).max(90),
  excludedSubjectCodes: z.array(z.string().min(1).max(10)),
});

export type ReviewCardSettings = z.infer<typeof reviewCardSettingsSchema>;

export const updateReviewCardSettingsSchema = reviewCardSettingsSchema.partial();
export type UpdateReviewCardSettingsInput = z.infer<typeof updateReviewCardSettingsSchema>;

export const createAvailabilityPresetSchema = z.object({
  nameAr: z.string().trim().min(2).max(120),
  isDefault: z.boolean().optional().default(false),
  slots: availabilitySlotsSchema,
});

export type CreateAvailabilityPresetInput = z.infer<typeof createAvailabilityPresetSchema>;

export interface AvailabilityPresetView {
  id: number;
  nameAr: string;
  isDefault: boolean;
  slots: AvailabilitySlot[];
}

const termZodSchema = z.enum([Term.T1, Term.T2, Term.T3]);

export const generateReviewCardSchema = z
  .object({
    studentId: z.number().int().positive(),
    referenceTerm: termZodSchema,
    targetTerm: termZodSchema,
    presetId: z.number().int().positive().optional(),
    availabilitySlots: availabilitySlotsSchema.optional(),
  })
  .refine((v) => v.presetId !== undefined || v.availabilitySlots !== undefined, {
    message: 'يجب اختيار قالب أو إدخال فترات الفراغ الأسبوعية',
  });

export type GenerateReviewCardInput = z.infer<typeof generateReviewCardSchema>;

export const generateBatchReviewCardsSchema = z
  .object({
    sourceType: z.enum(['CLASS', 'ANALYSIS', 'CUSTOM']),
    sourceRefId: z.number().int().positive().optional(),
    classId: z.number().int().positive().optional(),
    studentIds: z.array(z.number().int().positive()).min(1).optional(),
    referenceTerm: termZodSchema,
    targetTerm: termZodSchema,
    presetId: z.number().int().positive().optional(),
    availabilitySlots: availabilitySlotsSchema.optional(),
  })
  .refine((v) => v.presetId !== undefined || v.availabilitySlots !== undefined, {
    message: 'يجب اختيار قالب أو إدخال فترات الفراغ الأسبوعية',
  })
  .refine((v) => v.classId !== undefined || (v.studentIds !== undefined && v.studentIds.length > 0), {
    message: 'يجب تحديد القسم أو قائمة التلاميذ',
  });

export type GenerateBatchReviewCardsInput = z.infer<typeof generateBatchReviewCardsSchema>;

export const reviewCardSlotInputSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    subjectCode: z.string().min(1).max(10),
    taskType: z.enum([ReviewTaskType.REVISION, ReviewTaskType.EXERCISES, ReviewTaskType.SUMMARY]),
  })
  .refine((slot) => timeToMinutes(slot.endTime) > timeToMinutes(slot.startTime), {
    message: 'وقت النهاية يجب أن يكون بعد وقت البداية',
  });

export const updateReviewCardSlotsSchema = z
  .object({
    slots: z.array(reviewCardSlotInputSchema),
  })
  .refine((v) => !hasOverlappingSlots(v.slots), {
    message: 'توجد حصص متداخلة في نفس اليوم',
  });

export type UpdateReviewCardSlotsInput = z.infer<typeof updateReviewCardSlotsSchema>;

export const updateReviewCardStatusSchema = z.object({
  status: z.enum([ReviewCardStatus.DRAFT, ReviewCardStatus.FINALIZED, ReviewCardStatus.DELIVERED]),
});

export type UpdateReviewCardStatusInput = z.infer<typeof updateReviewCardStatusSchema>;

export const readinessQuerySchema = z.object({
  targetTerm: termZodSchema.default(Term.T2),
  referenceTerm: termZodSchema.optional(),
});

export type ReadinessQueryInput = z.infer<typeof readinessQuerySchema>;

export const impactQuerySchema = z.object({
  targetTerm: termZodSchema.default(Term.T2),
});

export type ImpactQueryInput = z.infer<typeof impactQuerySchema>;

export const listReviewCardsQuerySchema = z.object({
  targetTerm: termZodSchema.optional(),
  classId: z.coerce.number().int().positive().optional(),
  batchId: z.coerce.number().int().positive().optional(),
});

export type ListReviewCardsQueryInput = z.infer<typeof listReviewCardsQuerySchema>;

export const approveAllReviewCardsSchema = z.object({
  targetTerm: termZodSchema,
});

export type ApproveAllReviewCardsInput = z.infer<typeof approveAllReviewCardsSchema>;

export const printTermReviewCardsQuerySchema = z.object({
  targetTerm: termZodSchema.default(Term.T2),
});

export type PrintTermReviewCardsQueryInput = z.infer<typeof printTermReviewCardsQuerySchema>;

export interface ReviewCardSubjectView {
  id: number;
  subjectCode: string;
  subjectNameAr: string;
  coefficient: number;
  referenceMark: number | null;
  weaknessScore: number;
  weight: number;
  percentage: number;
  allocatedMinutes: number;
  insufficientTime: boolean;
}

export interface ReviewCardSlotView {
  id: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectCode: string;
  subjectNameAr: string;
  durationMinutes: number;
  taskType: ReviewTaskType;
}

export interface ReviewCardSummaryView {
  id: number;
  studentId: number;
  studentNameAr: string;
  classId: number;
  classNameAr: string;
  batchId: number | null;
  referenceTerm: Term;
  targetTerm: Term;
  startDate: string;
  endDate: string;
  effectiveStudyDays: number;
  totalWeeklyMinutes: number;
  status: ReviewCardStatus;
  insufficientSubjectsCount: number;
  slotsCount: number;
  topSubjectNameAr: string | null;
  topSubjectMark: number | null;
  createdAt: string;
}

export interface ReviewCardView extends ReviewCardSummaryView {
  availabilitySlots: AvailabilitySlot[];
  subjects: ReviewCardSubjectView[];
  slots: ReviewCardSlotView[];
}

export interface ReviewCardReadinessView {
  ready: boolean;
  targetTerm: Term;
  referenceTerm: Term;
  examStartsOn: string | null;
  daysUntilExam: number | null;
  effectiveStudyDays: number | null;
  holidayDays: number;
  minDaysBeforeExam: number;
  missingExamDate: boolean;
  insufficientDays: boolean;
  studentsWithGradesCount: number;
  studentsWithoutGradesCount: number;
  warnings: string[];
}

export interface BatchGenerationResultView {
  batchId: number;
  generatedCount: number;
  skippedFinalizedCount: number;
  skippedNoGradesCount: number;
  cardIds: number[];
}

export interface StudentSubjectImpactView {
  subjectCode: string;
  subjectNameAr: string;
  allocatedMinutes: number;
  referenceMark: number | null;
  targetMark: number | null;
  markDelta: number | null;
}

export interface StudentImpactRowView {
  reviewCardId: number;
  studentId: number;
  studentNameAr: string;
  classNameAr: string;
  status: ReviewCardStatus;
  referenceAverage: number | null;
  targetAverage: number | null;
  averageDelta: number | null;
  improved: boolean | null;
  subjects: StudentSubjectImpactView[];
}

export interface ReviewCardImpactView {
  targetTerm: Term;
  totalCards: number;
  evaluatedCount: number;
  improvedCount: number;
  meanAverageDelta: number | null;
  students: StudentImpactRowView[];
}
