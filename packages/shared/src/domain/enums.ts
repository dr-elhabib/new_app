/**
 * Stable domain enums. Anything that the Ministry can rename (stream labels,
 * schooling systems) is kept as data with an alias table, NOT here.
 */

/** The three kinds of school; each has its own adviser and menu. */
export const SchoolType = {
  PRIMARY: 'PRIMARY', // ابتدائي
  MIDDLE: 'MIDDLE', // متوسطة (CEM)
  SECONDARY: 'SECONDARY', // ثانوي (LYC)
} as const;
export type SchoolType = (typeof SchoolType)[keyof typeof SchoolType];

export const UserRole = {
  ADVISER: 'ADVISER',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AccountStatus = {
  PENDING: 'PENDING', // قيد المراجعة
  ACTIVE: 'ACTIVE',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;
export type AccountStatus = (typeof AccountStatus)[keyof typeof AccountStatus];

/** Academic term. */
export const Term = {
  T1: 'T1',
  T2: 'T2',
  T3: 'T3',
} as const;
export type Term = (typeof Term)[keyof typeof Term];

/** Grade levels, grouped by school type. Values match the Ministry labels' latin keys. */
export const Level = {
  // primary
  AP1: '1AP',
  AP2: '2AP',
  AP3: '3AP',
  AP4: '4AP',
  AP5: '5AP',
  // middle
  AM1: '1AM',
  AM2: '2AM',
  AM3: '3AM',
  AM4: '4AM',
  // secondary
  AS1: '1AS',
  AS2: '2AS',
  AS3: '3AS',
} as const;
export type Level = (typeof Level)[keyof typeof Level];

export const LEVELS_BY_SCHOOL_TYPE: Record<SchoolType, readonly Level[]> = {
  [SchoolType.PRIMARY]: [Level.AP1, Level.AP2, Level.AP3, Level.AP4, Level.AP5],
  [SchoolType.MIDDLE]: [Level.AM1, Level.AM2, Level.AM3, Level.AM4],
  [SchoolType.SECONDARY]: [Level.AS1, Level.AS2, Level.AS3],
};

export const Stream = {
  ST: 'ST',
  L: 'L',
  SE: 'SE',
  M: 'M',
  TM: 'TM',
  GE: 'GE',
  LP: 'LP',
  LE: 'LE',
} as const;
export type Stream = (typeof Stream)[keyof typeof Stream];

export const STREAMS_BY_LEVEL: Partial<Record<Level, readonly Stream[]>> = {
  [Level.AS1]: [Stream.ST, Stream.L],
  [Level.AS2]: [Stream.SE, Stream.M, Stream.TM, Stream.GE, Stream.LP, Stream.LE],
  [Level.AS3]: [Stream.SE, Stream.M, Stream.TM, Stream.GE, Stream.LP, Stream.LE],
};

/** Status of a planned activity/task on the year program. */
export const TaskStatus = {
  PLANNED: 'PLANNED',
  IN_PROGRESS: 'IN_PROGRESS',
  PAUSED: 'PAUSED',
  DONE: 'DONE',
  CANCELLED: 'CANCELLED',
  NOT_COMPLETED: 'NOT_COMPLETED',
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

/** How an interview/follow-up was closed. */
export const CaseOutcome = {
  RESOLVED: 'RESOLVED',
  CONTINUE: 'CONTINUE',
  REFERRED: 'REFERRED',
} as const;
export type CaseOutcome = (typeof CaseOutcome)[keyof typeof CaseOutcome];

/** Card step kinds (3.1 / 3.4). */
export const StepType = {
  MANUAL: 'MANUAL',
  OPEN_SCREEN: 'OPEN_SCREEN',
  DOWNLOAD_FILE: 'DOWNLOAD_FILE',
  OPEN_ANALYSIS: 'OPEN_ANALYSIS', // done when the result is saved / draft finalized (0.14)
  CHECK: 'CHECK', // ticks itself when its check passes
  DELIVER_LESSON: 'DELIVER_LESSON',
} as const;
export type StepType = (typeof StepType)[keyof typeof StepType];

/** Origin badge for an adviser's card copy (3.4). */
export const CardOrigin = {
  REFERENCE: 'REFERENCE', // مرجعية, unchanged copy
  MODIFIED: 'MODIFIED', // معدّلة
  OWN: 'OWN', // خاصة, built by the adviser
} as const;
export type CardOrigin = (typeof CardOrigin)[keyof typeof CardOrigin];

/** Analysis keys (decision 0.14). Old script codes are not used; mapping kept in docs only. */
export const AnalysisCode = {
  PAST_SCHOOLING: 'PAST_SCHOOLING',
  TERM_ANALYSIS: 'TERM_ANALYSIS', // parameterised across T1/T2/T3/annual
  GUIDANCE_PATHWAY: 'GUIDANCE_PATHWAY',
  STREAM_FIT: 'STREAM_FIT',
  PROGRESSIVE_ORIENTATION: 'PROGRESSIVE_ORIENTATION',
  EDUCATIONAL_ORGANIZATION: 'EDUCATIONAL_ORGANIZATION',
  CLASS_COUNCIL: 'CLASS_COUNCIL',
} as const;
export type AnalysisCode = (typeof AnalysisCode)[keyof typeof AnalysisCode];

/** What an uploaded file is for; each kind allows its own file types (1.8). */
export const FileKind = {
  ATTESTATION: 'ATTESTATION',
  IMAGE: 'IMAGE',
  SPREADSHEET: 'SPREADSHEET',
  ATTACHMENT: 'ATTACHMENT',
  HELPDESK_SCREENSHOT: 'HELPDESK_SCREENSHOT',
  HELPDESK_SNAPSHOT: 'HELPDESK_SNAPSHOT',
} as const;
export type FileKind = (typeof FileKind)[keyof typeof FileKind];

export const MIME = {
  PDF: 'application/pdf',
  PNG: 'image/png',
  JPEG: 'image/jpeg',
  XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  XLS: 'application/vnd.ms-excel',
  HTML_XLS: 'text/html',
  JSON: 'application/json',
} as const;

export const ALLOWED_MIME_BY_KIND: Record<FileKind, readonly string[]> = {
  [FileKind.ATTESTATION]: [MIME.PDF, MIME.PNG, MIME.JPEG],
  [FileKind.IMAGE]: [MIME.PNG, MIME.JPEG],
  [FileKind.SPREADSHEET]: [MIME.XLSX, MIME.XLS, MIME.HTML_XLS],
  [FileKind.ATTACHMENT]: [MIME.PDF, MIME.PNG, MIME.JPEG, MIME.XLSX, MIME.XLS, MIME.HTML_XLS],
  [FileKind.HELPDESK_SCREENSHOT]: [MIME.PNG, MIME.JPEG],
  [FileKind.HELPDESK_SNAPSHOT]: [MIME.JSON],
};

export const TimeType = {
  TEMPORARY: 'TEMPORARY',
  PERMANENT: 'PERMANENT',
  ON_ORDER: 'ON_ORDER',
} as const;
export type TimeType = (typeof TimeType)[keyof typeof TimeType];

