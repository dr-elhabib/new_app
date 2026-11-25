import { z } from 'zod';

export const JOURNAL_ACTIVITY_TYPES = [
  'INTERVIEW',
  'GROUP_SESSION',
  'FOLLOW_UP',
  'TASK',
  'INFORMATION_SESSION',
  'MEETING',
  'COUNCIL',
  'OTHER',
] as const;
export type JournalActivityType = (typeof JOURNAL_ACTIVITY_TYPES)[number];

export const JOURNAL_ACTIVITY_AR: Record<JournalActivityType, string> = {
  INTERVIEW: 'مقابلة فردية',
  GROUP_SESSION: 'حصة إرشاد جماعي',
  FOLLOW_UP: 'متابعة',
  TASK: 'مهمة من البرنامج',
  INFORMATION_SESSION: 'حصة إعلامية',
  MEETING: 'لقاء / اجتماع',
  COUNCIL: 'مجلس',
  OTHER: 'نشاط آخر',
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');

export const journalCreateSchema = z.object({
  date: isoDate,
  activityType: z.enum(JOURNAL_ACTIVITY_TYPES),
  titleAr: z.string().trim().min(1).max(255),
  audience: z.string().trim().max(60).nullable().optional(),
  beneficiaries: z.number().int().min(0).max(100000).default(0),
  durationMinutes: z.number().int().min(0).max(24 * 60).default(0),
  notes: z.string().trim().max(4000).nullable().optional(),
});
export type JournalCreateInput = z.infer<typeof journalCreateSchema>;

/** Any field may change on a manual entry; on a derived one only notes, duration and audience. */
export const journalUpdateSchema = journalCreateSchema.partial();
export type JournalUpdateInput = z.infer<typeof journalUpdateSchema>;

export interface JournalEntryView {
  id: number;
  date: string;
  activityType: JournalActivityType;
  titleAr: string;
  audience: string | null;
  beneficiaries: number;
  durationMinutes: number;
  notes: string | null;
  sourceKind: 'TASK' | 'TASK_STEP' | 'INTERVIEW' | 'FOLLOW_UP' | null;
  sourceId: number | null;
}

export type JournalReportKind = 'daily' | 'monthly' | 'term' | 'annual';

export interface JournalReport {
  kind: JournalReportKind;
  period: { label: string; from: string; to: string };
  rows: Array<{ activityType: JournalActivityType; count: number; beneficiaries: number; minutes: number }>;
  /** Listed for daily and monthly reports. */
  entries?: JournalEntryView[];
}
