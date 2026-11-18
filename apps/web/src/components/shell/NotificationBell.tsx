'use client';

import { notificationTextAr, type StoredNotification } from '@oriachad/shared';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

export function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<StoredNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchUnreadCount = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
    try {
      const res = await fetch('/api/notifications/unread-count');
      if (res.ok) {
        const data = (await res.json()) as { count: number };
        setUnreadCount(data.count);
      }
    } catch {
      // ignore network errors during background polling
    }
  }, []);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications?limit=10');
      if (res.ok) {
        const data = (await res.json()) as StoredNotification[];
        setNotifications(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchUnreadCount();
    const interval = setInterval(() => {
      void fetchUnreadCount();
    }, 30_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchUnreadCount();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (isOpen) {
      void fetchList();
    }
  }, [isOpen, fetchList]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markRead = async (id: number) => {
    try {
      await fetch(`/api/notifications/${id}/read`, {
        method: 'POST',
        headers: { 'x-oriachad': '1' },
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { 'x-oriachad': '1' },
      });
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
      );
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="الإشعارات"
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
        <div className="absolute end-0 z-50 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card/95 backdrop-blur-md p-2 shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
          <div className="flex items-center justify-between border-b border-border/80 px-3 py-2.5">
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

          <div className="max-h-80 overflow-y-auto divide-y divide-border/40 py-1">
            {loading && notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">جارٍ التحميل…</p>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <BellOff className="size-6 text-muted-foreground/40 mx-auto" aria-hidden="true" />
                <p className="text-xs text-muted-foreground">لا توجد إشعارات حالياً</p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = !item.readAt;
                const textFn = notificationTextAr[item.kind];
                const message = textFn ? textFn(item.payload) : item.kind;

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (isUnread) void markRead(item.id);
                    }}
                    className={`cursor-pointer rounded-xl p-2.5 text-xs sm:text-sm transition-colors ${
                      isUnread
                        ? 'bg-primary/5 hover:bg-primary/10 font-medium text-foreground'
                        : 'hover:bg-muted/60 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="leading-snug">{message}</span>
                      {isUnread && (
                        <span
                          className="size-2 rounded-full bg-primary shrink-0 mt-1"
                          aria-label="غير مقروء"
                        />
                      )}
                    </div>
                    <span className="mt-1 block text-[11px] text-muted-foreground/70">
                      {new Date(item.createdAt).toLocaleTimeString('ar-DZ', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
