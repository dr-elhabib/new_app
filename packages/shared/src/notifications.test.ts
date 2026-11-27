import { describe, expect, it } from 'vitest';
import {
  NotificationKind,
  notificationListQuerySchema,
  notificationTargetHref,
  notificationTextAr,
} from './index';

describe('notifications shared contract', () => {
  it('defines Arabic formatter for every NotificationKind including CARD_UPDATE_AVAILABLE', () => {
    for (const kind of Object.values(NotificationKind)) {
      const text = notificationTextAr[kind]({ titleAr: 'متابعة تجريبية' });
      expect(typeof text).toBe('string');
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toContain('undefined');
    }
    expect(notificationTextAr[NotificationKind.FOLLOW_UP_INACTIVE]()).not.toContain('undefined');
    expect(NotificationKind.CARD_UPDATE_AVAILABLE).toBe('CARD_UPDATE_AVAILABLE');
  });

  it('resolves notificationTargetHref safely for valid and missing payloads', () => {
    expect(notificationTargetHref(NotificationKind.FOLLOW_UP_INACTIVE, { followUpId: 12 })).toBe(
      '/casework/follow-ups/12',
    );
    expect(notificationTargetHref(NotificationKind.FOLLOW_UP_INACTIVE, {})).toBe(
      '/casework/follow-ups',
    );
    expect(notificationTargetHref(NotificationKind.FOLLOW_UP_INACTIVE, { followUpId: 'abc' })).toBe(
      '/casework/follow-ups',
    );
    expect(
      notificationTargetHref(NotificationKind.CARD_UPDATE_AVAILABLE, { referenceCardId: 5 }),
    ).toBe('/casework/cards');
    expect(notificationTargetHref(NotificationKind.SUPPORT_ACCEPTED, { supportId: 3 })).toBe(
      '/casework/catalogue',
    );
    expect(notificationTargetHref(NotificationKind.SUPPORT_DECLINED)).toBe('/casework/catalogue');
    expect(notificationTargetHref(NotificationKind.SUBSCRIPTION_EXPIRING)).toBe('/subscription');
    expect(notificationTargetHref(NotificationKind.RUN_SUCCEEDED)).toBe('/analyses');
    expect(notificationTargetHref(NotificationKind.RUN_FAILED)).toBe('/analyses');
  });

  it('validates notificationListQuerySchema defaults and bounds', () => {
    expect(notificationListQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(notificationListQuerySchema.parse({ unread: '1', limit: '10' })).toEqual({
      unread: '1',
      limit: 10,
    });
    expect(() => notificationListQuerySchema.parse({ limit: '0' })).toThrow();
    expect(() => notificationListQuerySchema.parse({ limit: '101' })).toThrow();
    expect(() => notificationListQuerySchema.parse({ limit: 'abc' })).toThrow();
    expect(() => notificationListQuerySchema.parse({ unread: 'yes' })).toThrow();
  });
});
