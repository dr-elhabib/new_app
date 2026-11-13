'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { OfflineCasework } from '@/lib/offline-casework';
import { useSession } from '@/lib/session';

export function SyncPill({ onSynced }: { onSynced?: () => void }) {
  const { session } = useSession();
  const userId = session?.user?.id;
  const [unsentCount, setUnsentCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const refreshCount = useCallback(async () => {
    if (!userId || typeof window === 'undefined') return;
    try {
      const store = new OfflineCasework(userId);
      const unsent = await store.listUnsent();
      setUnsentCount(unsent.length);
    } catch {
      /* IndexedDB error */
    }
  }, [userId]);

  const runSync = useCallback(async () => {
    if (!userId || typeof window === 'undefined' || !navigator.onLine) return;
    setSyncing(true);
    try {
      const store = new OfflineCasework(userId);
      const res = await store.syncAll(async (draft) => {
        return apiFetch<{ id: number }>('/api/interviews/submit', {
          method: 'POST',
          body: JSON.stringify(draft),
        });
      });
      if (res.sent > 0 && onSynced) {
        onSynced();
      }
    } catch {
      /* network or api error */
    } finally {
      await refreshCount();
      setSyncing(false);
    }
  }, [userId, onSynced, refreshCount]);

  useEffect(() => {
    refreshCount();
  }, [refreshCount]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      runSync();
    };
    const handleFocus = () => {
      refreshCount();
      runSync();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleFocus);
    };
  }, [runSync, refreshCount]);

  if (unsentCount === 0) return null;

  return (
    <button
      type="button"
      onClick={runSync}
      disabled={syncing}
      className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 shadow-sm hover:bg-amber-200 transition-colors"
      title="انقر للمزامنة اليدوية"
    >
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
      </span>
      <span>{syncing ? 'جاري الإرسال...' : `غير مُرسَل (${unsentCount})`}</span>
    </button>
  );
}
