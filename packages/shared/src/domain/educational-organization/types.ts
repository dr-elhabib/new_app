import type {
  OrganizationOverride,
  OrganizationSettingsBody,
} from '../../schemas/educational-organization';
import type {
  DiagnosisGroup,
  Finding,
  ProposedGroup,
  ResolvedRule,
} from '../findings';

export type OrganizationStation = 'T1' | 'T1T2';
export type PromotionStatus = 'PASS' | 'REPEAT' | 'LEAVE' | 'UNKNOWN';
export type RowKey = string; // `${level}|${stream}|${specialty}`, e.g. '2AM||', '1AS|ST|', '2AS|TM|ENG_CIV'
export type ValueSource =
  | 'MANUAL'
  | 'DEFAULT_CLASSES'
  | 'DEFAULT_ENROLLMENTS'
  | 'DEFAULT_LAST_YEAR_FLOW'
  | 'DEFAULT_GENERAL'
  | 'NONE';

export interface OrganizationRow {
  key: RowKey;
  levelCode: string;
  streamCode: string | null;
  specialtyCode: string | null;
  labelAr: string;
  levelOrder: number;
  order: number;
  isEntryLevel: boolean;
  isTopLevel: boolean;
  hasClassToday: boolean;
}

export interface OrganizationStudentInput {
  id: number;
  nameAr: string;
  classId: number;
  classCode: string;
  rowKey: RowKey;
  birthDate: string;
  repeatCount: number;
  status: 'ACTIVE' | 'TRANSFERRED' | 'REMOVED';
  average: number | null;
  subjects: Record<string, number | null>;
}

export interface OrganizationInput {
  station: OrganizationStation;
  schoolType: 'MIDDLE' | 'SECONDARY';
  schoolYearStartYear: number;
  rows: OrganizationRow[];
  classes: Array<{ id: number; code: string; rowKey: RowKey }>;
  students: OrganizationStudentInput[];
  movements: Record<RowKey, { arrivals: number; transfersOut: number }>;
  lastYearFlows: Array<{ from: RowKey; to: RowKey; count: number }>;
  settings: OrganizationSettingsBody;
  overrides: OrganizationOverride[];
  rules: ResolvedRule[];
  subjectNamesAr: Record<string, string>;
}

export interface RowCounts {
  registered: number;
  pass: number;
  repeat: number;
  leave: number;
  unknown: number;
  leavingWithPass: number;
  fromBelow: number;
  arrivals: number;
  transfersOut: number;
  headcount: number;
}

export interface RowGroups {
  maxPerGroup: number;
  effectiveMax: number;
  groupsNeeded: number;
  averagePerGroup: number | null;
  currentGroups: number;
  approvedGroups: number;
  difference: number; // needed - approved
  seatless: number;
  proposedNew: number;
  keptNew: number;
  averageAfter: number | null;
  smallGroup: boolean;
  decision: 'ACCEPTED' | 'MODIFIED' | 'REJECTED' | null;
  decisionReasonAr: string | null;
}

export interface EffectiveRowSettings {
  open: boolean;
  admissionAverage: number;
  maxAge: number | null;
  maxRepeats: number;
  expectedExamPassRate: number | null;
  maxPerGroup: number;
  approvedGroups: number;
  currentGroups: number;
  currentStudents: number;
  expectedIncoming: number;
  expectedOutgoing: number;
  sources: Record<
    | 'admissionAverage'
    | 'maxRepeats'
    | 'maxPerGroup'
    | 'approvedGroups'
    | 'expectedIncoming'
    | 'expectedOutgoing',
    ValueSource
  >;
}

export interface OrganizationDefaults {
  rows: Record<RowKey, EffectiveRowSettings>;
  flows: Record<
    RowKey,
    Array<{
      to: RowKey;
      ratePct: number | null;
      source: ValueSource;
      historyCount: number;
      historyTotal: number;
    }>
  >;
}

export interface OrganizationDiff {
  againstLabelAr: string;
  againstSavedAt: string;
  rows: Array<{
    key: RowKey;
    labelAr: string;
    headcount: [number, number];
    groupsNeeded: [number, number];
    proposedNew: [number, number];
  }>;
  studentsChanged: Array<{
    studentId: number;
    nameAr: string;
    from: PromotionStatus;
    to: PromotionStatus;
  }>;
}

export interface OrganizationRowResult {
  row: OrganizationRow;
  open: boolean;
  counts: RowCounts;
  groups: RowGroups;
  whyAr: string;
  shortfallWhyAr: string | null;
  sources: Record<string, ValueSource>;
  cellOverridden: boolean;
}

export interface OrganizationStudentLine {
  studentId: number;
  nameAr: string;
  classId: number;
  classCode: string;
  rowKey: RowKey;
  average: number | null;
  age: number;
  repeatCount: number;
  status: PromotionStatus;
  statusOverridden: boolean;
  whyAr: string;
}

export interface OrganizationResult {
  station: OrganizationStation;
  rows: OrganizationRowResult[];
  levels: Array<{
    levelCode: string;
    counts: RowCounts;
    groups: Pick<
      RowGroups,
      'groupsNeeded' | 'currentGroups' | 'approvedGroups' | 'proposedNew' | 'keptNew'
    >;
  }>;
  classes: Array<{
    classId: number;
    code: string;
    rowKey: RowKey;
    counts: Pick<RowCounts, 'registered' | 'pass' | 'repeat' | 'leave' | 'unknown'>;
    passersAverage: number | null;
  }>;
  students: OrganizationStudentLine[];
  flows: Array<{
    from: RowKey;
    passers: number;
    to: Array<{ key: RowKey; ratePct: number; count: number; source: ValueSource }>;
  }>;
  establishment: {
    counts: RowCounts;
    groupsNeeded: number;
    approvedGroups: number;
    proposedNew: number;
    keptNew: number;
    rooms: number | null;
    roomShortfall: number;
  };
  findings: Finding[];
  byDiagnosis: DiagnosisGroup[];
  proposedGroups: ProposedGroup[];
}
