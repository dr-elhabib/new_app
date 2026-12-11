/**
 * Canonical error codes shared by the API and the web app.
 *
 * Every failure the API returns carries one of these codes plus an optional
 * `field`. The web app maps the code to an Arabic message (see messages.ar.ts),
 * so the server never has to format user-facing text and messages stay
 * consistent across screens. This replaces today's "everything is HTTP 400
 * with a raw message".
 */
export const ErrorCode = {
  // generic
  UNKNOWN: 'UNKNOWN',
  VALIDATION: 'VALIDATION',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',

  // auth / access
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  FORBIDDEN: 'FORBIDDEN',
  ACCOUNT_NOT_ACTIVE: 'ACCOUNT_NOT_ACTIVE',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  RATE_LIMITED: 'RATE_LIMITED',
  SUBSCRIPTION_EXPIRED: 'SUBSCRIPTION_EXPIRED',
  CODE_INVALID: 'CODE_INVALID',
  CODE_EXPIRED: 'CODE_EXPIRED',
  CODE_TOO_MANY_ATTEMPTS: 'CODE_TOO_MANY_ATTEMPTS',

  // school years
  NO_SCHOOL_YEAR: 'NO_SCHOOL_YEAR',
  YEAR_READ_ONLY: 'YEAR_READ_ONLY',

  // uploads
  UPLOAD_TOO_LARGE: 'UPLOAD_TOO_LARGE',
  UPLOAD_TYPE_NOT_ALLOWED: 'UPLOAD_TYPE_NOT_ALLOWED',

  // imports
  IMPORT_HEADER_MISMATCH: 'IMPORT_HEADER_MISMATCH',
  IMPORT_HAS_ERRORS: 'IMPORT_HAS_ERRORS',
  FILE_SCHOOL_TYPE_MISMATCH: 'FILE_SCHOOL_TYPE_MISMATCH',

  // domain
  STUDENT_ALREADY_ACTIVE: 'STUDENT_ALREADY_ACTIVE',
  CLASS_HAS_STUDENTS: 'CLASS_HAS_STUDENTS',
  TERM_LOCKED: 'TERM_LOCKED',
  COUNCIL_CLOSED: 'COUNCIL_CLOSED',
  RUN_IN_PROGRESS: 'RUN_IN_PROGRESS',
  READINESS_FAILED: 'READINESS_FAILED',
  STEP_CYCLE: 'STEP_CYCLE',
  STEP_UNKNOWN_DEPENDENCY: 'STEP_UNKNOWN_DEPENDENCY',
  CARD_TASK_STARTED: 'CARD_TASK_STARTED',
  CARD_NOT_REFERENCE: 'CARD_NOT_REFERENCE',
  STEP_BLOCKED: 'STEP_BLOCKED',
  STEPS_PENDING: 'STEPS_PENDING',
  DIAGNOSIS_IN_USE: 'DIAGNOSIS_IN_USE',
  REVIEW_CARD_NO_ELIGIBLE_SUBJECTS: 'REVIEW_CARD_NO_ELIGIBLE_SUBJECTS',
  REVIEW_CARD_MISSING_EXAM_DATE: 'REVIEW_CARD_MISSING_EXAM_DATE',
  REVIEW_CARD_INSUFFICIENT_DAYS: 'REVIEW_CARD_INSUFFICIENT_DAYS',
  REVIEW_CARD_LOCKED: 'REVIEW_CARD_LOCKED',

  // reports
  RENDER_FAILED: 'RENDER_FAILED',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Shape every error response body takes. */
export interface ApiErrorBody {
  code: ErrorCode;
  /** Field path for a validation error, e.g. "email" or "students.3.birthDate". */
  field?: string;
  /** Machine-readable details (never shown raw to the user). */
  details?: unknown;
}

/**
 * Application error thrown on the server. The HTTP layer turns it into an
 * {@link ApiErrorBody}. Carries no Arabic text — the web app owns wording.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly field?: string;
  readonly details?: unknown;

  constructor(
    code: ErrorCode,
    opts: {
      status?: number;
      field?: string;
      details?: unknown;
      expected?: unknown;
      detected?: unknown;
      message?: string;
    } = {},
  ) {
    super(opts.message ?? code);
    this.name = 'AppError';
    this.code = code;
    this.status = opts.status ?? defaultStatusFor(code);
    this.field = opts.field;
    this.details =
      opts.details ??
      {
        ...(opts.expected !== undefined ? { expected: opts.expected } : {}),
        ...(opts.detected !== undefined ? { detected: opts.detected } : {}),
      };
  }

  toBody(): ApiErrorBody {
    return { code: this.code, field: this.field, details: this.details };
  }
}

function defaultStatusFor(code: ErrorCode): number {
  switch (code) {
    case ErrorCode.VALIDATION:
    case ErrorCode.IMPORT_HEADER_MISMATCH:
    case ErrorCode.IMPORT_HAS_ERRORS:
    case ErrorCode.FILE_SCHOOL_TYPE_MISMATCH:
    case ErrorCode.UPLOAD_TOO_LARGE:
    case ErrorCode.UPLOAD_TYPE_NOT_ALLOWED:
    case ErrorCode.READINESS_FAILED:
    case ErrorCode.STEP_CYCLE:
    case ErrorCode.STEP_UNKNOWN_DEPENDENCY:
    case ErrorCode.CODE_INVALID:
    case ErrorCode.CODE_EXPIRED:
    case ErrorCode.CODE_TOO_MANY_ATTEMPTS:
    case ErrorCode.REVIEW_CARD_NO_ELIGIBLE_SUBJECTS:
    case ErrorCode.REVIEW_CARD_MISSING_EXAM_DATE:
    case ErrorCode.REVIEW_CARD_INSUFFICIENT_DAYS:
      return 400;
    case ErrorCode.UNAUTHENTICATED:
    case ErrorCode.INVALID_CREDENTIALS:
    case ErrorCode.SESSION_EXPIRED:
      return 401;
    case ErrorCode.FORBIDDEN:
    case ErrorCode.ACCOUNT_NOT_ACTIVE:
    case ErrorCode.SUBSCRIPTION_EXPIRED:
    case ErrorCode.YEAR_READ_ONLY:
      return 403;
    case ErrorCode.NOT_FOUND:
      return 404;
    case ErrorCode.NO_SCHOOL_YEAR:
      return 409;
    case ErrorCode.CONFLICT:
    case ErrorCode.EMAIL_TAKEN:
    case ErrorCode.STUDENT_ALREADY_ACTIVE:
    case ErrorCode.CLASS_HAS_STUDENTS:
    case ErrorCode.TERM_LOCKED:
    case ErrorCode.COUNCIL_CLOSED:
    case ErrorCode.RUN_IN_PROGRESS:
    case ErrorCode.CARD_TASK_STARTED:
    case ErrorCode.STEP_BLOCKED:
    case ErrorCode.STEPS_PENDING:
    case ErrorCode.DIAGNOSIS_IN_USE:
    case ErrorCode.REVIEW_CARD_LOCKED:
      return 409;
    case ErrorCode.CARD_NOT_REFERENCE:
      return 400;
    case ErrorCode.RATE_LIMITED:
      return 429;
    default:
      return 500;
  }
}
