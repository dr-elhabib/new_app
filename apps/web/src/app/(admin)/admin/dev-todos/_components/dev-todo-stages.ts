import type {
  DevTodoEventType,
  DevTodoPriority,
  DevTodoStatus,
  DevTodoStatusColor,
  DevTodoStatusView,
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

export const STATUS_COLOR_STYLES: Record<
  DevTodoStatusColor,
  Omit<DevTodoStageMeta, 'key' | 'label'> & { labelAr: string }
> = {
  slate: {
    labelAr: 'رمادي',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    columnClass: 'border-slate-200 bg-slate-50/60',
    topBorderClass: 'border-t-slate-400',
    dotClass: 'bg-slate-400',
  },
  amber: {
    labelAr: 'أصفر',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    columnClass: 'border-amber-200/80 bg-amber-50/30',
    topBorderClass: 'border-t-amber-500',
    dotClass: 'bg-amber-500',
  },
  sky: {
    labelAr: 'أزرق سماوي',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    columnClass: 'border-sky-200/80 bg-sky-50/30',
    topBorderClass: 'border-t-sky-500',
    dotClass: 'bg-sky-500',
  },
  indigo: {
    labelAr: 'نيلي',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    columnClass: 'border-indigo-200/80 bg-indigo-50/30',
    topBorderClass: 'border-t-indigo-500',
    dotClass: 'bg-indigo-500',
  },
  emerald: {
    labelAr: 'أخضر',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    columnClass: 'border-emerald-200/80 bg-emerald-50/30',
    topBorderClass: 'border-t-emerald-500',
    dotClass: 'bg-emerald-500',
  },
  rose: {
    labelAr: 'أحمر',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    columnClass: 'border-rose-200/80 bg-rose-50/30',
    topBorderClass: 'border-t-rose-500',
    dotClass: 'bg-rose-500',
  },
  violet: {
    labelAr: 'بنفسجي',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
    columnClass: 'border-violet-200/80 bg-violet-50/30',
    topBorderClass: 'border-t-violet-500',
    dotClass: 'bg-violet-500',
  },
  orange: {
    labelAr: 'برتقالي',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    columnClass: 'border-orange-200/80 bg-orange-50/30',
    topBorderClass: 'border-t-orange-500',
    dotClass: 'bg-orange-500',
  },
};

export const DEFAULT_DEV_TODO_STATUSES: DevTodoStatusView[] = [
  { id: 1, key: 'draft', labelAr: 'مسودة', color: 'slate', position: 0, isInitial: true, isTerminal: false },
  { id: 2, key: 'reported', labelAr: 'مُبلّغ عنه', color: 'amber', position: 1, isInitial: true, isTerminal: false },
  { id: 3, key: 'processing', labelAr: 'قيد المعالجة', color: 'sky', position: 2, isInitial: false, isTerminal: false },
  { id: 4, key: 'development', labelAr: 'قيد التطوير', color: 'indigo', position: 3, isInitial: false, isTerminal: false },
  { id: 5, key: 'published', labelAr: 'منشور', color: 'emerald', position: 4, isInitial: false, isTerminal: true },
];

export function toStageMeta(s: DevTodoStatusView): DevTodoStageMeta {
  const style = STATUS_COLOR_STYLES[s.color] ?? STATUS_COLOR_STYLES.slate;
  return {
    key: s.key,
    label: s.labelAr,
    badgeClass: style.badgeClass,
    columnClass: style.columnClass,
    topBorderClass: style.topBorderClass,
    dotClass: style.dotClass,
  };
}

export function resolveStageMeta(
  statusKey: string,
  statuses: readonly DevTodoStatusView[] = DEFAULT_DEV_TODO_STATUSES,
): DevTodoStageMeta {
  const found = statuses.find((s) => s.key === statusKey);
  if (found) return toStageMeta(found);
  const fallback = DEV_TODO_STAGE_MAP[statusKey];
  if (fallback) return fallback;
  return {
    key: statusKey,
    label: statusKey,
    ...STATUS_COLOR_STYLES.slate,
  };
}

/** Returns neighbor statuses (next, prev, then rest) for quick transitions. */
export function getTransitionTargets(
  currentKey: string,
  statuses: readonly DevTodoStatusView[] = DEFAULT_DEV_TODO_STATUSES,
): string[] {
  const idx = statuses.findIndex((s) => s.key === currentKey);
  if (idx === -1) return statuses.map((s) => s.key).filter((k) => k !== currentKey);
  const next = statuses[idx + 1]?.key;
  const prev = statuses[idx - 1]?.key;
  const rest = statuses
    .map((s) => s.key)
    .filter((k) => k !== currentKey && k !== next && k !== prev);
  return [next, prev, ...rest].filter((k): k is string => Boolean(k));
}

export const DEV_TODO_STAGE_MAP: Record<DevTodoStatus, DevTodoStageMeta> = {
  draft: toStageMeta(DEFAULT_DEV_TODO_STATUSES[0]!),
  reported: toStageMeta(DEFAULT_DEV_TODO_STATUSES[1]!),
  processing: toStageMeta(DEFAULT_DEV_TODO_STATUSES[2]!),
  development: toStageMeta(DEFAULT_DEV_TODO_STATUSES[3]!),
  published: toStageMeta(DEFAULT_DEV_TODO_STATUSES[4]!),
};

export const DEV_TODO_STAGES: readonly DevTodoStageMeta[] = DEFAULT_DEV_TODO_STATUSES.map(toStageMeta);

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
