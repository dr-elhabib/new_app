export const NotificationKind = {
  RUN_SUCCEEDED: 'RUN_SUCCEEDED',
  RUN_FAILED: 'RUN_FAILED',
  SUBSCRIPTION_EXPIRING: 'SUBSCRIPTION_EXPIRING',
  SUPPORT_ACCEPTED: 'SUPPORT_ACCEPTED',
  SUPPORT_DECLINED: 'SUPPORT_DECLINED',
  FOLLOW_UP_INACTIVE: 'FOLLOW_UP_INACTIVE',
  CARD_UPDATE_AVAILABLE: 'CARD_UPDATE_AVAILABLE',
  HELPDESK_REPORT_REPLY: 'HELPDESK_REPORT_REPLY',
  HELPDESK_CHAT_REPLY: 'HELPDESK_CHAT_REPLY',
  HELPDESK_REPORT_NEW: 'HELPDESK_REPORT_NEW',
  HELPDESK_REPORT_ADVISER_REPLY: 'HELPDESK_REPORT_ADVISER_REPLY',
  HELPDESK_CHAT_NEW_MESSAGE: 'HELPDESK_CHAT_NEW_MESSAGE',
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
  [NotificationKind.HELPDESK_REPORT_REPLY]: (p) =>
    p?.subject ? `ردّ فريق الدعم على بلاغك: ${String(p.subject)}` : 'ردّ فريق الدعم على بلاغك',
  [NotificationKind.HELPDESK_CHAT_REPLY]: (p) =>
    p?.preview ? `رسالة جديدة من فريق الدعم: ${String(p.preview)}` : 'رسالة جديدة من فريق الدعم',
  [NotificationKind.HELPDESK_REPORT_NEW]: (p) =>
    p?.subject ? `بلاغ جديد عن مشكلة: ${String(p.subject)}` : 'بلاغ جديد عن مشكلة',
  [NotificationKind.HELPDESK_REPORT_ADVISER_REPLY]: (p) =>
    p?.subject ? `ردّ جديد على بلاغ: ${String(p.subject)}` : 'ردّ جديد على بلاغ',
  [NotificationKind.HELPDESK_CHAT_NEW_MESSAGE]: (p) =>
    p?.adviserName
      ? `رسالة جديدة في محادثة الدعم من ${String(p.adviserName)}`
      : 'رسالة جديدة في محادثة الدعم',
};

export interface NotificationDetailAr {
  title: string;
  preview: string | null;
  meta: string | null;
}

function strOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

/** Structured title, preview, and sender/establishment metadata for rich notification rendering. */
export function notificationDetailAr(
  kind: NotificationKind,
  payload?: Record<string, unknown>,
): NotificationDetailAr {
  const reportId = positiveIntOrNull(payload?.reportId);
  const subject = strOrNull(payload?.subject);
  const preview = strOrNull(payload?.preview);
  const adviserName = strOrNull(payload?.adviserName);
  const establishmentName = strOrNull(payload?.establishmentName);
  const metaParts = [establishmentName, adviserName].filter((v): v is string => v !== null);
  const meta = metaParts.length > 0 ? metaParts.join(' · ') : null;

  switch (kind) {
    case NotificationKind.HELPDESK_REPORT_NEW:
      return {
        title: 'بلاغ جديد عن مشكلة',
        preview: subject ? `${reportId ? `#${reportId} — ` : ''}${subject}` : null,
        meta,
      };
    case NotificationKind.HELPDESK_REPORT_ADVISER_REPLY:
      return {
        title: 'ردّ جديد على بلاغ',
        preview: preview
          ? `«${preview}»${subject ? ` — ${subject}` : ''}`
          : subject
            ? `${reportId ? `#${reportId} — ` : ''}${subject}`
            : null,
        meta,
      };
    case NotificationKind.HELPDESK_REPORT_REPLY:
      return {
        title: 'ردّ فريق الدعم على بلاغك',
        preview: preview ? `«${preview}»${subject ? ` — ${subject}` : ''}` : subject,
        meta: null,
      };
    case NotificationKind.HELPDESK_CHAT_NEW_MESSAGE:
      return {
        title: 'رسالة جديدة في محادثة الدعم',
        preview: preview ? `«${preview}»` : null,
        meta,
      };
    case NotificationKind.HELPDESK_CHAT_REPLY:
      return {
        title: 'رسالة جديدة من فريق الدعم',
        preview: preview ? `«${preview}»` : null,
        meta: null,
      };
    default:
      return {
        title: notificationTextAr[kind](payload),
        preview: null,
        meta: null,
      };
  }
}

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
    case NotificationKind.HELPDESK_REPORT_REPLY: {
      const reportId = positiveIntOrNull(payload?.reportId);
      return reportId ? `/helpdesk/${reportId}` : '/helpdesk';
    }
    case NotificationKind.HELPDESK_CHAT_REPLY:
      return '/help#support-chat';
    case NotificationKind.HELPDESK_REPORT_NEW:
    case NotificationKind.HELPDESK_REPORT_ADVISER_REPLY: {
      const reportId = positiveIntOrNull(payload?.reportId);
      return reportId ? `/admin/helpdesk/reports/${reportId}` : '/admin/helpdesk/reports';
    }
    case NotificationKind.HELPDESK_CHAT_NEW_MESSAGE: {
      const adviserId = positiveIntOrNull(payload?.adviserId);
      return adviserId ? `/admin/helpdesk/chats/${adviserId}` : '/admin/helpdesk/chats';
    }
    default:
      return null;
  }
}
