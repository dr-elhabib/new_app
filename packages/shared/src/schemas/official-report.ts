import { z } from 'zod';
import type { SchoolType, TaskStatus } from '../domain/enums';
import type { JournalReport } from './journal';

export const OFFICIAL_REPORT_KINDS = ['monthly', 'term', 'annual'] as const;
export type OfficialReportKind = (typeof OFFICIAL_REPORT_KINDS)[number];

export function isOfficialReportKind(v: string): v is OfficialReportKind {
  return (OFFICIAL_REPORT_KINDS as readonly string[]).includes(v);
}

export const officialReportQuerySchema = z.object({
  period: z.string().trim().min(1).max(10).optional(),
});
export type OfficialReportQuery = z.infer<typeof officialReportQuerySchema>;

/** A null `levelCode` means the level is unspecified («غير محدد»). */
export interface ReportLevelRef {
  levelCode: string | null;
  levelNameAr: string;
}

export interface SectorGroupView {
  streamCode: string | null;
  streamNameAr: string | null;
  girls: number;
  boys: number;
  total: number;
  repeatGirls: number;
  repeatBoys: number;
  repeatTotal: number;
}

export interface SectorLevelView extends ReportLevelRef {
  groups: SectorGroupView[];
}

export interface OfficialActivityView {
  programItemId: number;
  titleAr: string;
  plannedStart: string;
  plannedEnd: string;
  status: TaskStatus;
  progressPct: number;
  classCount: number;
  audienceAr: string;
  feedback: string | null;
}

export interface CareLevelCountView extends ReportLevelRef {
  count: number;
  topicsAr: string[];
}

export interface OfficialDatedItemView {
  date: string;
  titleAr: string;
}

/** A manual journal entry of type INFORMATION_SESSION, printed in §2 after the information tasks. */
export interface OfficialInfoSessionView {
  date: string;
  titleAr: string;
  audienceAr: string | null;
}

export interface OfficialReportView {
  kind: OfficialReportKind;
  period: JournalReport['period'];
  schoolType: SchoolType;
  adviserName: string;
  sector: { levels: SectorLevelView[] };
  information: { students: OfficialActivityView[]; sessions: OfficialInfoSessionView[] };
  guidance: OfficialActivityView[];
  care: {
    studentInterviews: CareLevelCountView[];
    parentInterviews: number;
    followUps: CareLevelCountView[];
    repeaters: { total: number; girls: number };
  };
  evaluation: { councils: OfficialDatedItemView[]; otherActivities: OfficialDatedItemView[] };
}
