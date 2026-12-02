'use client';

import type { SessionInfo } from '@oriachad/shared';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './api';
import { clearDocumentDrafts } from './document-drafts';
import { OfflineCasework } from './offline-casework';

const YEAR_KEY = 'oa_year';

/** The school year picked in the header selector (null = current year). */
export function getSelectedYearId(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(YEAR_KEY);
    const id = raw === null ? NaN : Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export function setSelectedYearId(id: number | null): void {
  try {
    if (id === null) window.sessionStorage.removeItem(YEAR_KEY);
    else window.sessionStorage.setItem(YEAR_KEY, String(id));
  } catch {
    /* storage unavailable: stay on the current year */
  }
}

export function useSession(): { session: SessionInfo | null; reload: () => Promise<void> } {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const reload = useCallback(async () => {
    const data = await apiFetch<SessionInfo>('/auth/me');
    setSession(data);
    if (data?.user?.id && typeof window !== 'undefined') {
      try {
        const store = new OfflineCasework(data.user.id);
        await store.forgetOthers();
      } catch {
        /* storage unavailable */
      }
    }
  }, []);
  useEffect(() => {
    reload().catch(() => {
      /* apiFetch already redirected to sign-in */
    });
  }, [reload]);
  return { session, reload };
}

export async function logout(): Promise<void> {
  // Signing out wipes the offline drafts of this device: never do it silently.
  try {
    const unsent = await OfflineCasework.countAllUnsent();
    if (unsent > 0 && !window.confirm(`لديك ${unsent} مسودة مقابلة غير مُرسَلة ستُحذف عند الخروج. هل تريد الخروج رغم ذلك؟`)) {
      return;
    }
  } catch {
    /* storage unavailable: nothing to lose */
  }
  try {
    if (typeof window !== 'undefined') {
      try {
        const store = new OfflineCasework(0);
        await store.wipe();
      } catch {
        /* storage unavailable */
      }
    }
    await apiFetch('/auth/logout', { method: 'POST' });
  } finally {
    clearDocumentDrafts();
    setSelectedYearId(null);
    window.location.assign('/login');
  }
}
