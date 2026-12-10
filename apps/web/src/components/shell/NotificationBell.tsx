'use client';

import {
  notificationDetailAr,
  NotificationKind,
  notificationTargetHref,
  type StoredNotification,
} from '@oriachad/shared';
import {
  Bell,
  BellOff,
  Bug,
  CheckCheck,
  CornerUpLeft,
  MessageCircle,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { useNotifications } from './use-notifications';

type NotificationTab = 'ALL' | 'UNREAD' | 'REPORTS' | 'CHATS';

const REPORT_KINDS = new Set<NotificationKind>([
  NotificationKind.HELPDESK_REPORT_NEW,
  NotificationKind.HELPDESK_REPORT_REPLY,
  NotificationKind.HELPDESK_REPORT_ADVISER_REPLY,
]);

const CHAT_KINDS = new Set<NotificationKind>([
  NotificationKind.HELPDESK_CHAT_REPLY,
  NotificationKind.HELPDESK_CHAT_NEW_MESSAGE,
]);

function formatNotificationDateTime(isoDatetime: string): string {
  const day = formatDayAr(isoDatetime.slice(0, 10));
  const time = formatTimeAr(isoDatetime);
  return time ? `${day} · ${time}` : day;
}

function NotificationIcon({ kind }: { kind: NotificationKind }) {
  if (kind === NotificationKind.HELPDESK_REPORT_NEW) {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
        <Bug className="size-4" aria-hidden="true" />
      </span>
    );
  }
  if (
    kind === NotificationKind.HELPDESK_REPORT_REPLY ||
    kind === NotificationKind.HELPDESK_REPORT_ADVISER_REPLY
  ) {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
        <CornerUpLeft className="size-4" aria-hidden="true" />
      </span>
    );
  }
  if (CHAT_KINDS.has(kind)) {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
        <MessageCircle className="size-4" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
      <Bell className="size-4" aria-hidden="true" />
    </span>
  );
}

export function NotificationBell() {
  const router = useRouter();
  const { unreadCount, notifications, loading, error, refreshList, markRead, markAllRead } =
    useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<NotificationTab>('ALL');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      void refreshList();
    }
  }, [isOpen, refreshList]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    return notifications.filter((item) => {
      if (tab === 'UNREAD') return !item.readAt;
      if (tab === 'REPORTS') return REPORT_KINDS.has(item.kind);
      if (tab === 'CHATS') return CHAT_KINDS.has(item.kind);
      return true;
    });
  }, [notifications, tab]);

  const handleItemClick = async (item: StoredNotification) => {
    if (!item.readAt) {
      const ok = await markRead(item.id);
      if (!ok) return;
    }
    const href = notificationTargetHref(item.kind, item.payload);
    if (href) {
      setIsOpen(false);
      router.push(href);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="الإشعارات"
        aria-expanded={isOpen}
        className="relative size-9 rounded-xl text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring flex items-center justify-center shadow-3xs"
      >
        <Bell className="size-4" aria-hidden="true" />

        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground ring-2 ring-card shadow-xs">
            {unreadCount > 9 ? '+9' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute end-0 z-50 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/80 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-foreground">الإشعارات</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {unreadCount} جديدة
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="flex items-center gap-1 text-xs font-medium text-primary hover:underline transition-colors"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                <span>تحديد الكل كمقروء</span>
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 border-b border-border/60 bg-muted/20 px-3 py-1.5 text-[11px]">
            {(
              [
                { key: 'ALL', label: 'الكل' },
                { key: 'UNREAD', label: 'غير مقروءة' },
                { key: 'REPORTS', label: 'البلاغات' },
                { key: 'CHATS', label: 'المحادثات' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTab(opt.key)}
                className={cn(
                  'rounded-lg px-2.5 py-1 font-semibold transition-colors',
                  tab === opt.key
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="mx-3 mt-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-border/50 p-1.5">
            {loading && notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">جارٍ التحميل…</p>
            ) : !error && filtered.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <BellOff className="size-6 text-muted-foreground/40 mx-auto" aria-hidden="true" />
                <p className="text-xs text-muted-foreground">لا توجد إشعارات حالياً</p>
              </div>
            ) : (
              filtered.map((item) => {
                const isUnread = !item.readAt;
                const detail = notificationDetailAr(item.kind, item.payload);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleItemClick(item)}
                    className={cn(
                      'flex w-full items-start gap-2.5 text-start cursor-pointer rounded-xl p-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isUnread
                        ? 'bg-primary/5 hover:bg-primary/10 font-medium text-foreground'
                        : 'hover:bg-muted/60 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <NotificationIcon kind={item.kind} />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold leading-snug text-foreground">
                          {detail.title}
                        </span>
                        {isUnread && (
                          <span
                            className="size-2 rounded-full bg-primary shrink-0 mt-1"
                            aria-label="غير مقروء"
                          />
                        )}
                      </div>
                      {detail.preview && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {detail.preview}
                        </p>
                      )}
                      {detail.meta && (
                        <p className="truncate text-[10px] text-muted-foreground/80">
                          {detail.meta}
                        </p>
                      )}
                      <span className="block pt-0.5 text-[10px] text-muted-foreground/70">
                        {formatNotificationDateTime(item.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
