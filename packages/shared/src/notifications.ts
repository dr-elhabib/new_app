export const NotificationKind = {
  RUN_SUCCEEDED: 'RUN_SUCCEEDED',
  RUN_FAILED: 'RUN_FAILED',
  SUBSCRIPTION_EXPIRING: 'SUBSCRIPTION_EXPIRING',
  SUPPORT_ACCEPTED: 'SUPPORT_ACCEPTED',
  SUPPORT_DECLINED: 'SUPPORT_DECLINED',
  FOLLOW_UP_INACTIVE: 'FOLLOW_UP_INACTIVE',
} as const;
export type NotificationKind = (typeof NotificationKind)[keyof typeof NotificationKind];

export const notificationTextAr: Record<string, (payload?: Record<string, unknown>) => string> = {
  [NotificationKind.RUN_SUCCEEDED]: () => 'اكتمل التحليل',
  [NotificationKind.RUN_FAILED]: () => 'فشل التحليل',
  [NotificationKind.SUBSCRIPTION_EXPIRING]: () => 'اشتراكك قارب على الانتهاء',
  [NotificationKind.SUPPORT_ACCEPTED]: () => 'تم قبول مقترح الدعم الخاص بك وإضافته للدليل الرسمي',
  [NotificationKind.SUPPORT_DECLINED]: () => 'تمت مراجعة مقترح الدعم الخاص بك',
  [NotificationKind.FOLLOW_UP_INACTIVE]: (p) =>
    `متابعة متوقفة منذ 30 يومًا: ${String(p?.titleAr ?? '')}`,
};

