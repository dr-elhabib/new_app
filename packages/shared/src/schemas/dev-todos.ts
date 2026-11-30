import { z } from 'zod';

export const DEV_TODO_TYPES = ['feature', 'bug'] as const;
export type DevTodoType = (typeof DEV_TODO_TYPES)[number];

export const DEV_TODO_STATUSES = [
  'draft',
  'reported',
  'processing',
  'development',
  'published',
] as const;
export type DevTodoStatus = string;

export const DEV_TODO_STATUS_COLORS = [
  'slate',
  'amber',
  'sky',
  'indigo',
  'emerald',
  'rose',
  'violet',
  'orange',
] as const;
export type DevTodoStatusColor = (typeof DEV_TODO_STATUS_COLORS)[number];

export interface DevTodoStatusView {
  id: number;
  key: string;
  labelAr: string;
  color: DevTodoStatusColor;
  position: number;
  isInitial: boolean;
  isTerminal: boolean;
}

export const DEV_TODO_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export type DevTodoPriority = (typeof DEV_TODO_PRIORITIES)[number];

export const DEV_TODO_EVENT_TYPES = [
  'created',
  'status_changed',
  'bug_spawned',
  'comment_added',
  'attachment_added',
] as const;
export type DevTodoEventType = (typeof DEV_TODO_EVENT_TYPES)[number];

/** Default stage transitions (used as fallback when custom statuses are not loaded). */
export const DEV_TODO_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ['reported'],
  reported: ['processing', 'draft'],
  processing: ['development', 'reported'],
  development: ['published', 'processing'],
  published: ['development'],
};

/** Returns true when transitioning a dev-todo from `from` to `to` is allowed. */
export function canTransitionDevTodo(from: DevTodoStatus, to: DevTodoStatus): boolean {
  return from !== to;
}

const devTodoTypeSchema = z.enum(DEV_TODO_TYPES);
const devTodoStatusSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9_-]+$/, 'يجب أن يحتوي مفتاح الحالة على أحرف إنجليزية صغيرة وأرقام فقط');
const devTodoPrioritySchema = z.enum(DEV_TODO_PRIORITIES);
const devTodoStatusColorSchema = z.enum(DEV_TODO_STATUS_COLORS);

export const devTodoStatusCreateSchema = z.object({
  key: devTodoStatusSchema,
  labelAr: z.string().trim().min(1).max(80),
  color: devTodoStatusColorSchema.default('slate'),
  position: z.number().int().min(0).max(1000).optional(),
  isInitial: z.boolean().default(false),
  isTerminal: z.boolean().default(false),
});
export type DevTodoStatusCreateRequest = z.input<typeof devTodoStatusCreateSchema>;
export type DevTodoStatusCreateInput = z.infer<typeof devTodoStatusCreateSchema>;

export const devTodoStatusUpdateSchema = z.object({
  labelAr: z.string().trim().min(1).max(80).optional(),
  color: devTodoStatusColorSchema.optional(),
  position: z.number().int().min(0).max(1000).optional(),
  isInitial: z.boolean().optional(),
  isTerminal: z.boolean().optional(),
});
export type DevTodoStatusUpdateRequest = z.input<typeof devTodoStatusUpdateSchema>;
export type DevTodoStatusUpdateInput = z.infer<typeof devTodoStatusUpdateSchema>;

const devTodoMutableFields = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(10000).nullable().optional(),
  type: devTodoTypeSchema,
  priority: devTodoPrioritySchema,
});

export const devTodoCreateSchema = devTodoMutableFields.extend({
  priority: devTodoPrioritySchema.default('medium'),
  initialStatus: devTodoStatusSchema.default('reported'),
});
export type DevTodoCreateRequest = z.input<typeof devTodoCreateSchema>;
export type DevTodoCreateInput = z.infer<typeof devTodoCreateSchema>;

export const devTodoUpdateSchema = devTodoMutableFields.partial();
export type DevTodoUpdateRequest = z.input<typeof devTodoUpdateSchema>;
export type DevTodoUpdateInput = z.infer<typeof devTodoUpdateSchema>;

export const devTodoTransitionSchema = z.object({
  toStatus: devTodoStatusSchema,
  note: z.string().trim().max(2000).nullable().optional(),
});
export type DevTodoTransitionRequest = z.input<typeof devTodoTransitionSchema>;
export type DevTodoTransitionInput = z.infer<typeof devTodoTransitionSchema>;

export const devTodoSpawnBugSchema = devTodoMutableFields
  .pick({ title: true, description: true })
  .extend({
    priority: devTodoPrioritySchema.default('high'),
  });
export type DevTodoSpawnBugRequest = z.input<typeof devTodoSpawnBugSchema>;
export type DevTodoSpawnBugInput = z.infer<typeof devTodoSpawnBugSchema>;

export const devTodoCommentCreateSchema = z.object({
  body: z.string().trim().min(1).max(5000),
});
export type DevTodoCommentCreateRequest = z.input<typeof devTodoCommentCreateSchema>;
export type DevTodoCommentCreateInput = z.infer<typeof devTodoCommentCreateSchema>;

export const devTodoListQuerySchema = z.object({
  status: devTodoStatusSchema.optional(),
  type: devTodoTypeSchema.optional(),
  priority: devTodoPrioritySchema.optional(),
  search: z.string().trim().max(200).optional(),
  parentTodoId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export type DevTodoListQueryRequest = z.input<typeof devTodoListQuerySchema>;
export type DevTodoListQueryInput = z.infer<typeof devTodoListQuerySchema>;

export interface DevTodoSummaryView {
  id: number;
  title: string;
  type: DevTodoType;
  status: DevTodoStatus;
  priority: DevTodoPriority;
  parentTodoId: number | null;
  childBugCount: number;
  reportedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DevTodoEventView {
  id: number;
  eventType: DevTodoEventType;
  fromStatus: DevTodoStatus | null;
  toStatus: DevTodoStatus | null;
  relatedTodoId: number | null;
  relatedTodoTitle: string | null;
  note: string | null;
  actorUserId: number | null;
  actorName: string | null;
  createdAt: string;
}

export interface DevTodoCommentView {
  id: number;
  todoId: number;
  body: string;
  authorUserId: number | null;
  authorName: string | null;
  createdAt: string;
}

export interface DevTodoAttachmentView {
  id: number;
  todoId: number;
  fileId: number;
  originalName: string;
  mime: string;
  sizeBytes: number;
  uploadedByUserId: number | null;
  uploadedByName: string | null;
  createdAt: string;
}

export interface DevTodoDetailView extends DevTodoSummaryView {
  description: string | null;
  parent: {
    id: number;
    title: string;
    type: DevTodoType;
    status: DevTodoStatus;
  } | null;
  childBugs: DevTodoSummaryView[];
  events: DevTodoEventView[];
  comments: DevTodoCommentView[];
  attachments: DevTodoAttachmentView[];
}

export interface DevTodoListResponse {
  items: DevTodoSummaryView[];
  total: number;
  countsByStatus: Record<string, number>;
  statuses?: DevTodoStatusView[];
}
