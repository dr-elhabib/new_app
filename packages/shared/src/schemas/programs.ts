import { z } from 'zod';
import type { TaskStatus } from '../domain/enums';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');

/** Statuses an adviser may set from the program; DONE comes only from finishing the task (2.16). */
const settableStatus = z.enum(['PLANNED', 'IN_PROGRESS', 'PAUSED', 'CANCELLED', 'NOT_COMPLETED']);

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
  titleAr: string;
  classIds: number[];
  plannedStart: string;
  plannedEnd: string;
  status: TaskStatus;
  statusReason: string | null;
  startedAt: string | null;
  doneAt: string | null;
  overdue: boolean;
  /** Steps done / total; done stays 0 until tasks keep step progress (2.16). */
  progress: { done: number; total: number };
}

export interface BuildProgramReport {
  created: number;
  skipped: number;
}
