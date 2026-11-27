'use client';

import type { StoredNotification } from '@oriachad/shared';
import { useCallback, useEffect, useState } from 'react';
import { notificationsService } from '@/services/notifications.service';

export interface UseNotificationsResult {
  unreadCount: number;
  notifications: StoredNotification[];
  loading: boolean;
  error: string | null;
  refreshList: () => Promise<void>;
  markRead: (id: number) => Promise<boolean>;
  markAllRead: () => Promise<boolean>;
}

export function useNotifications(): UseNotificationsResult {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<StoredNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUnreadCount = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
    try {
      const data = await notificationsService.unreadCount();
      setUnreadCount(data.count);
    } catch {
      // ignore transient network errors during background polling
    }
  }, []);

  const refreshList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setNotifications(await notificationsService.list(10));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الإشعارات');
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

  const markRead = useCallback(async (id: number): Promise<boolean> => {
    setError(null);
    try {
      await notificationsService.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة الإشعار');
      return false;
    }
  }, []);

  const markAllRead = useCallback(async (): Promise<boolean> => {
    setError(null);
    try {
      await notificationsService.markAllRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
      );
      setUnreadCount(0);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديد الإشعارات كمقروءة');
      return false;
    }
  }, []);

  return {
    unreadCount,
    notifications,
    loading,
    error,
    refreshList,
    markRead,
    markAllRead,
  };
}
