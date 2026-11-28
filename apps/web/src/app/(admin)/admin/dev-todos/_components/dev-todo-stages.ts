import type {
  DevTodoEventType,
  DevTodoPriority,
  DevTodoStatus,
  DevTodoType,
} from '@oriachad/shared';

export interface DevTodoStageMeta {
  key: DevTodoStatus;
  label: string;
  badgeClass: string;
  columnClass: string;
  topBorderClass: string;
  dotClass: string;
}

export const DEV_TODO_STAGE_MAP: Record<DevTodoStatus, DevTodoStageMeta> = {
  draft: {
    key: 'draft',
    label: 'مسودة',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    columnClass: 'border-slate-200 bg-slate-50/60',
    topBorderClass: 'border-t-slate-400',
    dotClass: 'bg-slate-400',
  },
  reported: {
    key: 'reported',
    label: 'مُبلّغ عنه',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    columnClass: 'border-amber-200/80 bg-amber-50/30',
    topBorderClass: 'border-t-amber-500',
    dotClass: 'bg-amber-500',
  },
  processing: {
    key: 'processing',
    label: 'قيد المعالجة',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    columnClass: 'border-sky-200/80 bg-sky-50/30',
    topBorderClass: 'border-t-sky-500',
    dotClass: 'bg-sky-500',
  },
  development: {
    key: 'development',
    label: 'قيد التطوير',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    columnClass: 'border-indigo-200/80 bg-indigo-50/30',
    topBorderClass: 'border-t-indigo-500',
    dotClass: 'bg-indigo-500',
  },
  published: {
    key: 'published',
    label: 'منشور',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    columnClass: 'border-emerald-200/80 bg-emerald-50/30',
    topBorderClass: 'border-t-emerald-500',
    dotClass: 'bg-emerald-500',
  },
};

export const DEV_TODO_STAGES: readonly DevTodoStageMeta[] = [
  DEV_TODO_STAGE_MAP.draft,
  DEV_TODO_STAGE_MAP.reported,
  DEV_TODO_STAGE_MAP.processing,
  DEV_TODO_STAGE_MAP.development,
  DEV_TODO_STAGE_MAP.published,
] as const;

export interface DevTodoTypeMeta {
  key: DevTodoType;
  label: string;
  badgeClass: string;
}

export const DEV_TODO_TYPE_MAP: Record<DevTodoType, DevTodoTypeMeta> = {
  feature: {
    key: 'feature',
    label: 'ميزة',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
  },
  bug: {
    key: 'bug',
    label: 'خطأ',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export interface DevTodoPriorityMeta {
  key: DevTodoPriority;
  label: string;
  badgeClass: string;
  dotClass: string;
}

export const DEV_TODO_PRIORITY_MAP: Record<DevTodoPriority, DevTodoPriorityMeta> = {
  low: {
    key: 'low',
    label: 'منخفضة',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400',
  },
  medium: {
    key: 'medium',
    label: 'متوسطة',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-500',
  },
  high: {
    key: 'high',
    label: 'عالية',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    dotClass: 'bg-orange-500',
  },
  critical: {
    key: 'critical',
    label: 'حرجة',
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
    dotClass: 'bg-red-500',
  },
};

export const DEV_TODO_EVENT_LABELS: Record<DevTodoEventType, string> = {
  created: 'تم الإنشاء',
  status_changed: 'تغيير المرحلة',
  bug_spawned: 'تسجيل خطأ مرتبط',
  comment_added: 'إضافة تعليق',
  attachment_added: 'إرفاق ملف',
};

/** Formats a byte count into a concise human-readable label. */
export function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('ar-DZ', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Formats an ISO timestamp for Arabic RTL display. */
export function formatDevTodoDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return DATE_TIME_FORMATTER.format(parsed);
}
