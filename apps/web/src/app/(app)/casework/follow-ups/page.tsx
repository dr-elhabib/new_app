'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { FollowUpRow } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

const STATUS_AR: Record<FollowUpRow['status'], string> = {
  OPEN: 'مفتوحة',
  RESOLVED: 'محلولة',
  REFERRED: 'محالة',
};

export default function FollowUpsPage() {
  const [rows, setRows] = useState<FollowUpRow[]>([]);
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<FollowUpRow[]>('/follow-ups')
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, []);

  const shown = rows.filter((r) => (tab === 'open' ? r.status === 'OPEN' : r.status !== 'OPEN'));

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">المتابعات</h1>
          <p className="text-sm mt-1">
            <Link href="/casework/interviews" className="underline">
              المقابلات
            </Link>
          </p>
        </div>
        <div className="flex border rounded-md overflow-hidden text-sm" role="tablist">
          {(['open', 'closed'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`px-4 py-2 ${tab === k ? 'bg-muted font-semibold' : ''}`}
            >
              {k === 'open' ? 'مفتوحة' : 'مغلقة'} (
              {rows.filter((r) => (k === 'open') === (r.status === 'OPEN')).length})
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md text-sm border bg-destructive/10 text-destructive">
          {error}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="p-10 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          {tab === 'open'
            ? 'لا توجد متابعات مفتوحة. افتح متابعة من صفحة مقابلة أو من ملف التلميذ.'
            : 'لا توجد متابعات مغلقة.'}
        </p>
      ) : (
        <ul className="divide-y border rounded-lg bg-card">
          {shown.map((r) => (
            <li key={r.id}>
              <Link
                href={`/casework/follow-ups/${r.id}`}
                className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-muted/40"
              >
                <div>
                  <div className="font-semibold">{r.titleAr}</div>
                  <div className="text-sm text-muted-foreground">{r.studentName}</div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {r.stale && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800">متوقفة</span>
                  )}
                  <span className="px-2 py-0.5 rounded bg-muted">{STATUS_AR[r.status]}</span>
                  <span className="text-muted-foreground">آخر نشاط {r.lastActivityOn}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
