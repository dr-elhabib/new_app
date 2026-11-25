import { z } from 'zod';
import type {
  DirectionShedDto,
  RequiredProcedureDto,
  SupportCounselorDto,
  SupportStudentDto,
} from './diagnosis-resources';

export const diagnosisSupportSchema = z.object({
  key: z.string().min(1),
  titleAr: z.string().min(1),
  bodyAr: z.string().min(1),
});
export type DiagnosisSupport = z.infer<typeof diagnosisSupportSchema>;

export const createDiagnosisSchema = z.object({
  categoryAr: z.string().min(1).max(100),
  titleAr: z.string().min(1).max(255),
  descriptionAr: z.string().nullable().optional(),
  supports: z.array(diagnosisSupportSchema).default([]),
  legalProcedures: z.array(z.string()).default([]),
  directions: z.array(z.string()).default([]),
});
export type CreateDiagnosisInput = z.infer<typeof createDiagnosisSchema>;

export const updateDiagnosisSchema = z.object({
  categoryAr: z.string().min(1).max(100).optional(),
  titleAr: z.string().min(1).max(255).optional(),
  descriptionAr: z.string().nullable().optional(),
  supports: z.array(diagnosisSupportSchema).optional(),
  legalProcedures: z.array(z.string()).optional(),
  directions: z.array(z.string()).optional(),
});
export type UpdateDiagnosisInput = z.infer<typeof updateDiagnosisSchema>;

export const adviserSupportCreateSchema = z.object({
  diagnosisId: z.number().int().positive().nullable().optional(),
  titleAr: z.string().min(1).max(255),
  bodyAr: z.string().min(1),
});
export type AdviserSupportCreateInput = z.infer<typeof adviserSupportCreateSchema>;

export const adviserSupportUpdateSchema = z.object({
  titleAr: z.string().min(1).max(255).optional(),
  bodyAr: z.string().min(1).optional(),
});
export type AdviserSupportUpdateInput = z.infer<typeof adviserSupportUpdateSchema>;

export interface MergedSupportItem {
  id?: number;
  key: string;
  titleAr: string;
  bodyAr: string;
  origin: 'OFFICIAL' | 'MINE';
  suggestionStatus?: 'PENDING' | 'ACCEPTED' | 'DECLINED' | null;
}

export interface DiagnosisView {
  id: number;
  categoryAr: string;
  titleAr: string;
  descriptionAr: string | null;
  version: number;
  supports: MergedSupportItem[];
  legalProcedures: string[];
  directions: string[];
  supportStudents: SupportStudentDto[];
  supportCounselors: SupportCounselorDto[];
  requiredProcedures: RequiredProcedureDto[];
  directionSheds: DirectionShedDto[];
}

export interface DiagnosisSnapshotItem {
  id: number;
  titleAr: string;
  categoryAr: string;
  supportStudents?: SupportStudentDto[];
  supportCounselors?: SupportCounselorDto[];
  requiredProcedures?: RequiredProcedureDto[];
  directionSheds?: DirectionShedDto[];
}

export interface DiagnosisSnapshot {
  id: number;
  version: number;
  titleAr: string;
  categoryAr: string;
  supports: DiagnosisSupport[];
  supportStudents: SupportStudentDto[];
  supportCounselors: SupportCounselorDto[];
  requiredProcedures: RequiredProcedureDto[];
  directionSheds: DirectionShedDto[];
  diagnosisIds?: number[];
  items?: DiagnosisSnapshotItem[];
}

export interface AdviserSupportDto {
  id: number;
  adviserId: number;
  diagnosisId: number | null;
  titleAr: string;
  bodyAr: string;
  suggestedAt: string | null;
  suggestionStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED' | null;
  createdAt: string;
}

export const interviewKindEnum = z.enum(['INDIVIDUAL', 'GROUP']);
export type InterviewKind = z.infer<typeof interviewKindEnum>;

export const interviewStatusEnum = z.enum(['SCHEDULED', 'IN_PROGRESS', 'DONE', 'CANCELLED']);
export type InterviewStatus = z.infer<typeof interviewStatusEnum>;

export const interviewOutcomeEnum = z.enum(['RESOLVED', 'CONTINUE', 'REFERRED']);
export type InterviewOutcome = z.infer<typeof interviewOutcomeEnum>;

export const interviewAttendanceItemSchema = z.object({
  studentId: z.number().int().positive(),
  present: z.boolean().default(true),
});
export type InterviewAttendanceItem = z.infer<typeof interviewAttendanceItemSchema>;

export const selectedResourceIdsSchema = z.object({
  supportStudentIds: z.array(z.number().int().positive()).default([]),
  supportCounselorIds: z.array(z.number().int().positive()).default([]),
  requiredProcedureIds: z.array(z.number().int().positive()).default([]),
  directionShedIds: z.array(z.number().int().positive()).default([]),
});
export type SelectedResourceIds = z.infer<typeof selectedResourceIdsSchema>;

export const EMPTY_SELECTED_RESOURCE_IDS: SelectedResourceIds = {
  supportStudentIds: [],
  supportCounselorIds: [],
  requiredProcedureIds: [],
  directionShedIds: [],
};

export const interviewCreateSchema = z.object({
  kind: interviewKindEnum.default('INDIVIDUAL'),
  withParent: z.boolean().optional(),
  studentId: z.number().int().positive().nullable().optional(),
  groupId: z.number().int().positive().nullable().optional(),
  studentIds: z.array(z.number().int().positive()).optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  diagnosisId: z.number().int().positive().nullable().optional(),
  diagnosisIds: z.array(z.number().int().positive()).optional(),
  followUpId: z.number().int().positive().nullable().optional(),
  selectedResourceIds: selectedResourceIdsSchema.optional(),
  notes: z.string().nullable().optional(),
  confidentialNotes: z.string().nullable().optional(),
  clientSubmissionId: z.string().uuid().nullable().optional(),
});
export type InterviewCreateInput = z.infer<typeof interviewCreateSchema>;
/** What a client sends to `POST /interviews`: `kind` may be omitted (defaults to INDIVIDUAL). */
export type InterviewCreateRequest = z.input<typeof interviewCreateSchema>;

export const interviewActivityLogItemSchema = z.object({
  id: z.string(),
  text: z.string(),
  time: z.string(),
  createdAt: z.string().optional(),
});
export type InterviewActivityLogItem = z.infer<typeof interviewActivityLogItemSchema>;

export const interviewUpdateSchema = z.object({
  kind: interviewKindEnum.optional(),
  withParent: z.boolean().optional(),
  studentId: z.number().int().positive().nullable().optional(),
  groupId: z.number().int().positive().nullable().optional(),
  studentIds: z.array(z.number().int().positive()).optional(),
  attendance: z.array(interviewAttendanceItemSchema).optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  diagnosisId: z.number().int().positive().nullable().optional(),
  diagnosisIds: z.array(z.number().int().positive()).optional(),
  notes: z.string().nullable().optional(),
  confidentialNotes: z.string().nullable().optional(),
  outcome: interviewOutcomeEnum.nullable().optional(),
  nextStep: z.string().nullable().optional(),
  selectedResourceIds: selectedResourceIdsSchema.optional(),
  durationSeconds: z.number().int().min(0).optional(),
  activityLogs: z.array(interviewActivityLogItemSchema).optional(),
});
export type InterviewUpdateInput = z.infer<typeof interviewUpdateSchema>;

export const interviewConductSchema = z.object({
  conductedAt: z.string().datetime().optional(),
  tickedSupportKeys: z.array(z.string()).default([]),
  selectedResourceIds: selectedResourceIdsSchema.optional(),
  notes: z.string().nullable().optional(),
  confidentialNotes: z.string().nullable().optional(),
  outcome: interviewOutcomeEnum,
  nextStep: z.string().nullable().optional(),
  attendance: z.array(interviewAttendanceItemSchema).optional(),
  durationSeconds: z.number().int().min(0).optional(),
  activityLogs: z.array(interviewActivityLogItemSchema).optional(),
});
export type InterviewConductInput = z.infer<typeof interviewConductSchema>;
/** What a client sends to `POST /interviews/:id/conduct`: `tickedSupportKeys` may be omitted. */
export type InterviewConductRequest = z.input<typeof interviewConductSchema>;

export const interviewStartSchema = z.object({});
export type InterviewStartInput = z.infer<typeof interviewStartSchema>;

export const interviewEndSchema = z.object({
  openNewInterview: z.boolean().default(false),
});
export type InterviewEndInput = z.infer<typeof interviewEndSchema>;
/** What a client sends to `POST /interviews/:id/end`: `openNewInterview` may be omitted. */
export type InterviewEndRequest = z.input<typeof interviewEndSchema>;

export const selectSupportsSchema = z.object({
  diagnosisId: z.number().int().positive(),
  supportStudentIds: z.array(z.number().int()).default([]),
  supportCounselorIds: z.array(z.number().int()).default([]),
  requiredProcedureIds: z.array(z.number().int()).default([]),
  directionShedIds: z.array(z.number().int()).default([]),
});
export type SelectSupportsInput = z.infer<typeof selectSupportsSchema>;

export interface SelectSupportsView {
  diagnosisId: number;
  supportStudentIds: number[];
  supportCounselorIds: number[];
  requiredProcedureIds: number[];
  directionShedIds: number[];
}

export interface InterviewAttendanceView {
  studentId: number;
  present: boolean;
  fullName?: string;
}

export interface InterviewView {
  id: number;
  adviserId: number;
  schoolYearId: number;
  number: number;
  formattedNumber?: string;
  kind: InterviewKind;
  studentId: number | null;
  groupId: number | null;
  parentId?: number | null;
  withParent?: boolean;
  scheduledAt: string | null;
  conductedAt: string | null;
  status: InterviewStatus;
  diagnosisSnapshot: DiagnosisSnapshot | null;
  diagnosisIds?: number[];
  tickedSupportKeys: string[];
  selectedResourceIds: SelectedResourceIds;
  notes: string | null;
  confidentialNotes?: string | null;
  outcome: InterviewOutcome | null;
  nextStep: string | null;
  durationSeconds?: number;
  activityLogs?: InterviewActivityLogItem[];
  followUpId: number | null;
  clientSubmissionId: string | null;
  attendance?: InterviewAttendanceView[];
  student?: {
    id: number;
    fullName: string;
    normalizedName: string;
    classCode?: string | null;
  } | null;
  group?: {
    id: number;
    nameAr: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewStatusCounts {
  all: number;
  scheduled: number;
  inProgress: number;
  done: number;
  cancelled: number;
}

export interface InterviewsPage {
  items: InterviewView[];
  total: number;
  counts?: InterviewStatusCounts;
}

export type InterviewExport = Omit<InterviewView, 'confidentialNotes'>;


// --- Follow-ups (2.24) ---

export const followUpKindEnum = z.enum(['INDIVIDUAL', 'GROUP']);
export type FollowUpKind = z.infer<typeof followUpKindEnum>;

export const followUpCreateSchema = z.object({
  kind: followUpKindEnum.default('INDIVIDUAL'),
  studentId: z.number().int().positive().nullable().optional(),
  groupId: z.number().int().positive().nullable().optional(),
  diagnosisId: z.number().int().positive().nullable().optional(),
  titleAr: z.string().trim().max(255).optional().default(''),
  description: z.string().trim().max(4000).nullable().optional(),
  resourceUrl: z.string().url().nullable().optional(),
  /** Link an existing interview of the same student to the new follow-up. */
  fromInterviewId: z.number().int().positive().optional(),
}).refine(
  (v) => (v.kind === 'INDIVIDUAL' ? (!!v.studentId && !v.groupId) : (!!v.groupId && !v.studentId)),
  { path: ['studentId'], message: 'Provide studentId for INDIVIDUAL or groupId for GROUP, not both' },
);
export type FollowUpCreateInput = z.infer<typeof followUpCreateSchema>;
/** What a client sends to `POST /follow-ups`: fields with defaults (`kind`, `titleAr`) may be omitted. */
export type FollowUpCreateRequest = z.input<typeof followUpCreateSchema>;

export const followUpCloseSchema = z.object({
  status: z.enum(['RESOLVED', 'REFERRED']),
  closeSummary: z.string().trim().min(10).max(4000),
});
export type FollowUpCloseInput = z.infer<typeof followUpCloseSchema>;

export const followUpUpdateSchema = z.object({
  diagnosisId: z.number().int().positive().nullable().optional(),
  titleAr: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  resourceUrl: z.string().url().nullable().optional(),
});
export type FollowUpUpdateInput = z.infer<typeof followUpUpdateSchema>;

export type FollowUpStatus = 'OPEN' | 'RESOLVED' | 'REFERRED';

export interface FollowUpRow {
  id: number;
  number: number;
  kind: FollowUpKind;
  studentId: number | null;
  studentName: string | null;
  groupId: number | null;
  groupName: string | null;
  diagnosisId: number | null;
  diagnosisTitle: string | null;
  diagnosisCategory?: string | null;
  titleAr: string;
  description: string | null;
  resourceUrl: string | null;
  status: FollowUpStatus;
  openedOn: string;
  closedOn: string | null;
  lastActivityOn: string;
  /** OPEN with no activity for 30 days or more (متوقفة). */
  stale: boolean;
}

/** One line of a follow-up's timeline. Never carries confidential interview notes. */
export type TimelineEntry =
  | { kind: 'OPENED'; date: string; titleAr: string }
  | { kind: 'CLOSED'; date: string; status: FollowUpStatus; summary: string }
  | {
      kind: 'INTERVIEW';
      date: string;
      interviewId: number;
      number: number;
      status: string;
      outcome: string | null;
      diagnosisTitle: string | null;
    }
  /** Unweighted mean of the term's present marks, two decimals; dated by the term's end when known. */
  | { kind: 'TERM_AVERAGE'; date: string | null; term: string; average: number };

// --- Guidance groups (2.25) ---

const ids = z.array(z.number().int().positive());

export const groupCreateSchema = z.discriminatedUnion('source', [
  z.object({ source: z.literal('CLASS'), nameAr: z.string().trim().min(1).max(255), classIds: ids.min(1) }),
  z.object({ source: z.literal('LIST'), nameAr: z.string().trim().min(1).max(255), studentIds: ids.min(1) }),
  z.object({
    source: z.literal('DIAGNOSIS'),
    nameAr: z.string().trim().min(1).max(255),
    diagnosisId: z.number().int().positive(),
  }),
]);
export type GroupCreateInput = z.infer<typeof groupCreateSchema>;

export const groupMembersSchema = z.object({ studentIds: ids });
export type GroupMembersInput = z.infer<typeof groupMembersSchema>;

export type GroupSource = 'CLASS' | 'LIST' | 'DIAGNOSIS' | 'ANALYSIS';

export interface GroupRow {
  id: number;
  nameAr: string;
  source: GroupSource;
  membersCount: number;
  sessionsCount: number;
}

export interface GroupView extends GroupRow {
  diagnosisId: number | null;
  members: Array<{ studentId: number; fullName: string; classCode?: string | null }>;
  sessions: Array<{
    interviewId: number;
    number: number;
    status: string;
    date: string | null;
    attendance: Array<{ studentId: number; present: boolean }>;
  }>;
}

// --- Offline submit (2.23) ---

/**
 * An interview note written offline: conduct `interviewId`, or create one for
 * `studentId` and conduct it. `clientSubmissionId` makes a resend a no-op.
 */
export const interviewSubmitSchema = interviewConductSchema.extend({
  clientSubmissionId: z.string().uuid(),
  interviewId: z.number().int().positive().optional(),
  studentId: z.number().int().positive().optional(),
  diagnosisId: z.number().int().positive().nullable().optional(),
}).refine((v) => v.interviewId || v.studentId, { path: ['studentId'], message: 'REQUIRED' });
export type InterviewSubmitInput = z.infer<typeof interviewSubmitSchema>;

/** Accept an adviser suggestion by admin (`POST /admin/diagnoses/supports/:id/accept`). */
export const acceptSuggestionSchema = z
  .object({
    diagnosisId: z.number().int().positive().optional(),
  })
  .default({});
export type AcceptSuggestionInput = z.infer<typeof acceptSuggestionSchema>;
