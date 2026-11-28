import { z } from 'zod';
import type { SchoolType, TaskStatus } from '../domain/enums';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');

/** Statuses an adviser may set from the program; DONE comes only from finishing the task (2.16). */
/** Statuses an adviser can set directly on a program item; DONE comes only from completing the task. */
export const settableTaskStatusEnum = z.enum([
  'PLANNED',
  'IN_PROGRESS',
  'PAUSED',
  'CANCELLED',
  'NOT_COMPLETED',
]);
export type SettableTaskStatus = z.infer<typeof settableTaskStatusEnum>;
const settableStatus = settableTaskStatusEnum;

const NEEDS_REASON = new Set(['CANCELLED', 'NOT_COMPLETED']);

export const updateProgramItemSchema = z
  .object({
    plannedStart: isoDate.optional(),
    plannedEnd: isoDate.optional(),
    status: settableStatus.optional(),
    statusReason: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.plannedStart && v.plannedEnd && v.plannedEnd < v.plannedStart) {
      ctx.addIssue({ code: 'custom', path: ['plannedEnd'], message: 'END_BEFORE_START' });
    }
    if (v.status && NEEDS_REASON.has(v.status) && !v.statusReason) {
      ctx.addIssue({ code: 'custom', path: ['statusReason'], message: 'REASON_REQUIRED' });
    }
  });
export type UpdateProgramItemInput = z.infer<typeof updateProgramItemSchema>;

export const createProgramItemSchema = z
  .object({
    titleAr: z.string().trim().min(1).max(255),
    plannedStart: isoDate,
    plannedEnd: isoDate,
    classIds: z.array(z.number().int().positive()).default([]),
  })
  .refine((v) => v.plannedEnd >= v.plannedStart, {
    path: ['plannedEnd'],
    message: 'END_BEFORE_START',
  });
export type CreateProgramItemInput = z.infer<typeof createProgramItemSchema>;

export interface ProgramItemView {
  id: number;
  technicalCardId: number | null;
  cardCode?: string | null;
  categoryCode: string | null;
  categoryNameAr?: string | null;
  audience?: SchoolType | 'ALL' | null;
  titleAr: string;
  classIds: number[];
  plannedStart: string;
  plannedEnd: string;
  status: TaskStatus;
  statusReason: string | null;
  startedAt: string | null;
  doneAt: string | null;
  overdue: boolean;
  isPermanent?: boolean;
  runMonth?: number | null;
  runWeek?: number | null;
  /** Steps done / total: the task's own steps once started, else the card's (done = 0).*/
  progress: { done: number; total: number };
}

export interface BuildProgramReport {
  created: number;
  skipped: number;
  removed?: number;
}

export const buildYearProgramSchema = z.object({
  cardIds: z.array(z.number().int().positive()).optional(),
  removeCardIds: z.array(z.number().int().positive()).optional(),
});
export type BuildYearProgramInput = z.infer<typeof buildYearProgramSchema>;

// --- Tasks (2.16) ---

export const stepDoneSchema = z.object({
  doneOn: isoDate,
  note: z.string().trim().max(2000).nullable().optional(),
  attachmentFileId: z.number().int().positive().nullable().optional(),
});
export type StepDoneInput = z.infer<typeof stepDoneSchema>;

export const taskDoneSchema = z.object({
  doneOn: isoDate,
  feedback: z.string().trim().max(2000).nullable().optional(),
});
export type TaskDoneInput = z.infer<typeof taskDoneSchema>;

export const StepCompletionMode = {
  MANUAL: 'MANUAL',
  AUTO: 'AUTO',
} as const;
export type StepCompletionMode = (typeof StepCompletionMode)[keyof typeof StepCompletionMode];

export interface TaskStepView {
  position: number;
  titleAr: string;
  kind: string;
  target: string | null;
  dependsOnPositions: number[];
  doneOn: string | null;
  note: string | null;
  attachmentFileId: number | null;
  done: boolean;
  /** A dependency is not done yet. */
  blocked: boolean;
  completionMode: StepCompletionMode;
  autoSourceRef: string | null;
  suggestedDone: boolean;
}

export interface TaskView extends ProgramItemView {
  feedback: string | null;
  steps: TaskStepView[];
}

// --- Week program (2.17) ---

const slotRef = z.object({
  day: z.number().int().min(0).max(4),
  period: z.number().int().min(1).max(8),
});

/**
 * PUT a slot: `moveFrom` moves an existing slot here; otherwise the slot is set
 * to a program item (`programItemId`) or a custom item (`titleAr`).
 */
export const putWeekSlotSchema = z
  .object({
    moveFrom: slotRef.optional(),
    programItemId: z.number().int().positive().nullable().optional(),
    classId: z.number().int().positive().nullable().optional(),
    titleAr: z.string().trim().min(1).max(255).optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .refine((v) => v.moveFrom || v.programItemId || v.titleAr, {
    path: ['titleAr'],
    message: 'REQUIRED',
  });
export type PutWeekSlotInput = z.infer<typeof putWeekSlotSchema>;

export interface WeekSlotView {
  id: number;
  day: number;
  period: number;
  programItemId: number | null;
  programItemStatus?: TaskStatus | null;
  classId: number | null;
  titleAr: string;
  note: string | null;
  isCustom: boolean;
}

export interface WeekView {
  week: number;
  /** Sunday..Thursday dates of the school week. */
  dates: string[];
  /** One flag per day: the date is a holiday. */
  holidayDays: boolean[];
  slots: WeekSlotView[];
}

export interface AutoFillReport {
  placed: number;
  unplaced: Array<{ programItemId: number; titleAr: string }>;
}

export interface CopyWeekReport {
  copied: number;
  skipped: number;
}
