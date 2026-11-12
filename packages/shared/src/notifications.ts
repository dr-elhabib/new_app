export const NotificationKind = {
  RUN_SUCCEEDED: 'RUN_SUCCEEDED',
  RUN_FAILED: 'RUN_FAILED',
  SUBSCRIPTION_EXPIRING: 'SUBSCRIPTION_EXPIRING',
} as const;
export type NotificationKind = (typeof NotificationKind)[keyof typeof NotificationKind];

export const notificationTextAr: Record<string, (payload?: Record<string, unknown>) => string> = {
  [NotificationKind.RUN_SUCCEEDED]: () => 'اكتمل التحليل',
  [NotificationKind.RUN_FAILED]: () => 'فشل التحليل',
  [NotificationKind.SUBSCRIPTION_EXPIRING]: () => 'اشتراكك قارب على الانتهاء',
};

