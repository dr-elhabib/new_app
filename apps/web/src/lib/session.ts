'use client';

import type { SessionInfo } from '@oriachad/shared';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './api';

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
    setSession(await apiFetch<SessionInfo>('/auth/me'));
  }, []);
  useEffect(() => {
    reload().catch(() => {
      /* apiFetch already redirected to sign-in */
    });
  }, [reload]);
  return { session, reload };
}

export async function logout(): Promise<void> {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } finally {
    setSelectedYearId(null);
    window.location.assign('/login');
  }
}
