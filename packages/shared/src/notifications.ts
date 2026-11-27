export const NotificationKind = {
  RUN_SUCCEEDED: 'RUN_SUCCEEDED',
  RUN_FAILED: 'RUN_FAILED',
  SUBSCRIPTION_EXPIRING: 'SUBSCRIPTION_EXPIRING',
  SUPPORT_ACCEPTED: 'SUPPORT_ACCEPTED',
  SUPPORT_DECLINED: 'SUPPORT_DECLINED',
  FOLLOW_UP_INACTIVE: 'FOLLOW_UP_INACTIVE',
  CARD_UPDATE_AVAILABLE: 'CARD_UPDATE_AVAILABLE',
} as const;
export type NotificationKind = (typeof NotificationKind)[keyof typeof NotificationKind];

export const notificationTextAr: Record<
  NotificationKind,
  (payload?: Record<string, unknown>) => string
> = {
  [NotificationKind.RUN_SUCCEEDED]: () => 'اكتمل التحليل',
  [NotificationKind.RUN_FAILED]: () => 'فشل التحليل',
  [NotificationKind.SUBSCRIPTION_EXPIRING]: () => 'اشتراكك قارب على الانتهاء',
  [NotificationKind.SUPPORT_ACCEPTED]: () => 'تم قبول مقترح الدعم الخاص بك وإضافته للدليل الرسمي',
  [NotificationKind.SUPPORT_DECLINED]: () => 'تمت مراجعة مقترح الدعم الخاص بك',
  [NotificationKind.FOLLOW_UP_INACTIVE]: (p) =>
    `متابعة متوقفة منذ 30 يومًا: ${String(p?.titleAr ?? '')}`,
  [NotificationKind.CARD_UPDATE_AVAILABLE]: () => 'يتوفر تحديث جديد لبطاقة تقنية',
};

function positiveIntOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

/** Resolve the in-app route for a notification, or null if non-navigable. */
export function notificationTargetHref(
  kind: NotificationKind,
  payload?: Record<string, unknown>,
): string | null {
  switch (kind) {
    case NotificationKind.FOLLOW_UP_INACTIVE: {
      const followUpId = positiveIntOrNull(payload?.followUpId);
      return followUpId ? `/casework/follow-ups/${followUpId}` : '/casework/follow-ups';
    }
    case NotificationKind.CARD_UPDATE_AVAILABLE:
      return '/casework/cards';
    case NotificationKind.SUPPORT_ACCEPTED:
    case NotificationKind.SUPPORT_DECLINED:
      return '/casework/catalogue';
    case NotificationKind.SUBSCRIPTION_EXPIRING:
      return '/subscription';
    case NotificationKind.RUN_SUCCEEDED:
    case NotificationKind.RUN_FAILED:
      return '/analyses';
    default:
      return null;
  }
}
