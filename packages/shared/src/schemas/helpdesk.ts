import { z } from 'zod';

export const HelpdeskReportStatus = {
  OPEN: 'OPEN',
  ANSWERED: 'ANSWERED',
  SOLVED: 'SOLVED',
} as const;
export type HelpdeskReportStatus =
  (typeof HelpdeskReportStatus)[keyof typeof HelpdeskReportStatus];

export const CaptureLevel = {
  FULL: 'FULL',
  TECHNICAL: 'TECHNICAL',
} as const;
export type CaptureLevel = (typeof CaptureLevel)[keyof typeof CaptureLevel];

export const HELPDESK_SUPPORT_SIGNATURE_AR = 'فريق الدعم';

const helpdeskRequestEntrySchema = z.object({
  at: z.string(),
  method: z.string(),
  path: z.string(),
  status: z.number().int().nullable(),
  durationMs: z.number(),
  errorCode: z.string().nullable(),
  requestId: z.string().nullable(),
  requestBody: z.unknown().optional(),
  responseBody: z.unknown().optional(),
});

const helpdeskErrorEntrySchema = z.object({
  at: z.string(),
  kind: z.enum(['uncaught', 'rejection', 'console']),
  message: z.string(),
  stack: z.string().nullable(),
});

export interface HelpdeskRequestEntry {
  at: string;
  method: string;
  path: string;
  status: number | null;
  durationMs: number;
  errorCode: string | null;
  requestId: string | null;
  requestBody?: unknown;
  responseBody?: unknown;
}

export interface HelpdeskErrorEntry {
  at: string;
  kind: 'uncaught' | 'rejection' | 'console';
  message: string;
  stack: string | null;
}

export interface HelpdeskSnapshot {
  schemaVersion: 1;
  captureLevel: CaptureLevel;
  capturedAt: string;
  app: { version: string | null; build?: string | null };
  user: {
    id: number;
    role: string;
    establishmentId: number | null;
    schoolType: string | null;
  };
  context: {
    url: string;
    route: string | null;
    helpScreenKey: string | null;
    selectedSchoolYearId: number | null;
    online: boolean;
  };
  environment: {
    userAgent: string;
    language: string;
    timeZone: string;
    viewport: { w: number; h: number; dpr: number };
  };
  requests: HelpdeskRequestEntry[];
  errors: HelpdeskErrorEntry[];
  offline: { pendingCasework: number };
  truncated: boolean;
}

export const helpdeskSnapshotSchema: z.ZodType<HelpdeskSnapshot> = z.object({
  schemaVersion: z.literal(1),
  captureLevel: z.enum([CaptureLevel.FULL, CaptureLevel.TECHNICAL]),
  capturedAt: z.string(),
  app: z.object({
    version: z.string().nullable(),
    build: z.string().nullable().optional(),
  }),
  user: z.object({
    id: z.number().int(),
    role: z.string(),
    establishmentId: z.number().int().nullable(),
    schoolType: z.string().nullable(),
  }),
  context: z.object({
    url: z.string(),
    route: z.string().nullable(),
    helpScreenKey: z.string().nullable(),
    selectedSchoolYearId: z.number().int().nullable(),
    online: z.boolean(),
  }),
  environment: z.object({
    userAgent: z.string(),
    language: z.string(),
    timeZone: z.string(),
    viewport: z.object({
      w: z.number(),
      h: z.number(),
      dpr: z.number(),
    }),
  }),
  requests: z.array(helpdeskRequestEntrySchema),
  errors: z.array(helpdeskErrorEntrySchema),
  offline: z.object({
    pendingCasework: z.number().int().nonnegative(),
  }),
  truncated: z.boolean(),
});

export const helpdeskReportCreateSchema = z.object({
  subject: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(5000),
});
export type HelpdeskReportCreateInput = z.infer<typeof helpdeskReportCreateSchema>;

export const helpdeskMessageCreateSchema = z.object({
  body: z.string().trim().min(1).max(5000),
});
export type HelpdeskMessageCreateInput = z.infer<typeof helpdeskMessageCreateSchema>;

export const helpdeskChatMessageCreateSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  helpScreenKey: z.string().max(100).nullable().optional(),
});
export type HelpdeskChatMessageCreateInput = z.infer<typeof helpdeskChatMessageCreateSchema>;

export const helpdeskAdminChatMessageCreateSchema = helpdeskChatMessageCreateSchema.pick({
  body: true,
});
export type HelpdeskAdminChatMessageCreateInput = z.infer<
  typeof helpdeskAdminChatMessageCreateSchema
>;

export const helpdeskAfterQuerySchema = z.object({
  after: z.coerce.number().int().min(0).default(0),
});
export type HelpdeskAfterQueryInput = z.infer<typeof helpdeskAfterQuerySchema>;

export const helpdeskReportListQuerySchema = z.object({
  archived: z
    .enum(['0', '1'])
    .default('0')
    .transform((v) => v === '1'),
});
export type HelpdeskReportListQueryInput = z.infer<typeof helpdeskReportListQuerySchema>;

export const helpdeskAdminReportListQuerySchema = helpdeskReportListQuerySchema.extend({
  status: z
    .enum([HelpdeskReportStatus.OPEN, HelpdeskReportStatus.ANSWERED, HelpdeskReportStatus.SOLVED])
    .optional(),
  adviserId: z.coerce.number().int().positive().optional(),
  route: z.string().max(200).optional(),
  errorCode: z.string().max(40).optional(),
  appVersion: z.string().max(40).optional(),
  q: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type HelpdeskAdminReportListQueryInput = z.infer<
  typeof helpdeskAdminReportListQuerySchema
>;
export type HelpdeskAdminReportListQueryRequest = z.input<
  typeof helpdeskAdminReportListQuerySchema
>;

export type HelpdeskAuthor = 'ADVISER' | 'SUPPORT';

export interface HelpdeskConfigView {
  captureLevel: CaptureLevel;
}

export interface HelpdeskMessageView {
  id: number;
  body: string;
  createdAt: string;
  author: HelpdeskAuthor;
  authorName: string;
  fileIds: number[];
}

export interface HelpdeskReportListItemView {
  id: number;
  subject: string;
  status: HelpdeskReportStatus;
  lastMessageAt: string;
  unread: boolean;
  archived: boolean;
  route: string | null;
  appVersion: string;
  errorCodes: string[];
  adviser: { id: number; fullName: string; establishmentName: string | null } | null;
}

export interface HelpdeskReportListResponse {
  items: HelpdeskReportListItemView[];
  total: number;
}

export interface HelpdeskReportDetailView extends HelpdeskReportListItemView {
  description: string;
  createdAt: string;
  captureLevel: CaptureLevel;
  helpScreenKey: string | null;
  screenshotFileId: number | null;
  snapshotFileId: number;
  devTodoId: number | null;
  solvedAt: string | null;
  messages: HelpdeskMessageView[];
}

export interface HelpdeskChatMessageView {
  id: number;
  body: string;
  createdAt: string;
  author: HelpdeskAuthor;
  authorName: string;
  helpScreenKey: string | null;
}

export interface HelpdeskChatView {
  messages: HelpdeskChatMessageView[];
}

export interface HelpdeskAdminChatListItemView {
  adviserId: number;
  adviserName: string;
  establishmentName: string | null;
  lastMessageAt: string;
  lastMessagePreview: string;
  unread: boolean;
}
