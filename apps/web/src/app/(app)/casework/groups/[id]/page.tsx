'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { GroupView, InterviewView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<GroupView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<GroupView>(`/groups/${id}`)
      .then(setGroup)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, [id]);

  useEffect(load, [load]);

  const newSession = async () => {
    try {
      const iv = await apiFetch<InterviewView>(`/groups/${id}/sessions`, { method: 'POST' });
      router.push(`/casework/interviews/${iv.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر إنشاء الحصة.');
    }
  };

  const removeMember = async (studentId: number) => {
    if (!group || !confirm('إخراج التلميذ من الفوج؟')) return;
    try {
      const g = await apiFetch<GroupView>(`/groups/${id}/members`, {
        method: 'PUT',
        body: JSON.stringify({
          studentIds: group.members.map((m) => m.studentId).filter((s) => s !== studentId),
        }),
      });
      setGroup(g);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر التعديل.');
    }
  };

  const archive = async () => {
    if (!confirm('أرشفة هذا الفوج؟')) return;
    await apiFetch(`/groups/${id}/archive`, { method: 'POST' });
    router.push('/casework/groups');
  };

  if (!group)
    return (
      <p className="p-12 text-center text-sm text-muted-foreground">{error ?? 'جاري التحميل...'}</p>
    );

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">{group.nameAr}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {group.membersCount} تلميذ · {group.sessionsCount} حصة
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={newSession}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
          >
            حصة جديدة
          </button>
          <button
            type="button"
            onClick={archive}
            className="px-4 py-2 border rounded-md text-sm text-destructive hover:bg-destructive/10"
          >
            أرشفة
          </button>
          <Link
            href="/casework/groups"
            className="px-4 py-2 border rounded-md text-sm hover:bg-muted"
          >
            الأفواج
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md text-sm border bg-destructive/10 text-destructive">
          {error}
        </div>
      )}

      <div className="overflow-x-auto border rounded-lg">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="p-2 text-start">التلميذ</th>
              {group.sessions.map((s) => (
                <th key={s.interviewId} className="p-2 text-center whitespace-nowrap">
                  <Link href={`/casework/interviews/${s.interviewId}`} className="hover:underline">
                    #{s.number}
                  </Link>
                  <div className="text-xs font-normal text-muted-foreground">{s.date ?? '—'}</div>
                </th>
              ))}
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {group.members.map((m) => (
              <tr key={m.studentId} className="border-t">
                <td className="p-2">{m.fullName}</td>
                {group.sessions.map((s) => {
                  const a = s.attendance.find((x) => x.studentId === m.studentId);
                  return (
                    <td
                      key={s.interviewId}
                      className="p-2 text-center"
                      aria-label={a ? (a.present ? 'حاضر' : 'غائب') : 'غير مسجل'}
                    >
                      {s.status !== 'DONE' ? '·' : a ? (a.present ? '✓' : '✗') : '—'}
                    </td>
                  );
                })}
                <td className="p-2 text-end">
                  <button
                    type="button"
                    onClick={() => removeMember(m.studentId)}
                    className="text-xs text-muted-foreground hover:text-destructive"
                  >
                    إخراج
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        يُسجَّل الحضور عند إنجاز الحصة من صفحة المقابلة.
      </p>
    </div>
  );
}
