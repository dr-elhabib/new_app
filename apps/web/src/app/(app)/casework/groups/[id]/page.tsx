'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Users, Calendar } from 'lucide-react';
import type { GroupView, InterviewView } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/layout';
import { OdooStatButton } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<GroupView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [removeStudentId, setRemoveStudentId] = useState<number | null>(null);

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

  const handleRemoveMember = async () => {
    if (!group || removeStudentId === null) return;
    try {
      const g = await apiFetch<GroupView>(`/groups/${id}/members`, {
        method: 'PUT',
        body: JSON.stringify({
          studentIds: group.members.map((m) => m.studentId).filter((s) => s !== removeStudentId),
        }),
      });
      setGroup(g);
      setRemoveStudentId(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر التعديل.');
    }
  };

  const handleArchive = async () => {
    try {
      await apiFetch(`/groups/${id}/archive`, { method: 'POST' });
      router.push('/casework/groups');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّرت أرشفة الفوج.');
    }
  };

  if (!group)
    return (
      <p className="p-12 text-center text-sm text-muted-foreground">{error ?? 'جاري التحميل…'}</p>
    );

  const studentToRemove = group.members.find((m) => m.studentId === removeStudentId);

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{group.nameAr}</h1>

      <ControlPanel
        breadcrumbs={[
          { label: 'الإرشاد' },
          { label: 'أفواج الإرشاد', href: '/casework/groups' },
          { label: group.nameAr },
        ]}
        primaryAction={{
          label: '+ حصة جديدة',
          onClick: newSession,
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setArchiveConfirmOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-md border border-destructive/30 bg-destructive/5 px-3 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
            >
              أرشفة الفوج
            </button>
            <Link
              href="/casework/groups"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              العودة للأفواج
            </Link>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main Sheet Container */}
      <OdooSheet>
        {/* Stat Buttons and Title */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <h2 className="text-xl font-bold text-foreground">{group.nameAr}</h2>
            <p className="text-xs text-muted-foreground mt-1">
              متابعة أعضاء الفوج وحصص الإرشاد المنجزة وسجل الحضور والغياب.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OdooStatButton
              icon={Users}
              count={group.membersCount}
              label="تلاميذ الفوج"
              variant="primary"
            />
            <OdooStatButton
              icon={Calendar}
              count={group.sessionsCount}
              label="حصص منجزة"
              variant="default"
            />
          </div>
        </div>

        {/* Members and Sessions Attendance Matrix */}
        <div className="space-y-3 pt-6">
          <h3 className="text-sm font-bold text-foreground">جدول الحضور والمتابعة</h3>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 border-b border-border text-xs">
                <tr>
                  <th className="p-3 text-start font-semibold text-foreground">التلميذ</th>
                  {group.sessions.map((s) => (
                    <th key={s.interviewId} className="p-3 text-center whitespace-nowrap font-semibold">
                      <Link
                        href={`/casework/interviews/${s.interviewId}`}
                        className="text-primary hover:underline"
                      >
                        #{s.number}
                      </Link>
                      <div className="text-[11px] font-normal text-muted-foreground mt-0.5">
                        {s.date ?? '—'}
                      </div>
                    </th>
                  ))}
                  <th className="p-3 text-end font-semibold text-foreground">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {group.members.map((m) => (
                  <tr key={m.studentId} className="hover:bg-muted/20 transition-colors">
                    <td className="p-3 font-medium text-foreground">{m.fullName}</td>
                    {group.sessions.map((s) => {
                      const a = s.attendance.find((x) => x.studentId === m.studentId);
                      return (
                        <td
                          key={s.interviewId}
                          className="p-3 text-center font-medium"
                          aria-label={a ? (a.present ? 'حاضر' : 'غائب') : 'غير مسجل'}
                        >
                          {s.status !== 'DONE' ? (
                            <span className="text-muted-foreground">·</span>
                          ) : a ? (
                            a.present ? (
                              <span className="text-emerald-600 font-bold">✓</span>
                            ) : (
                              <span className="text-rose-600 font-bold">✗</span>
                            )
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="p-3 text-end">
                      <button
                        type="button"
                        onClick={() => setRemoveStudentId(m.studentId)}
                        className="text-xs text-muted-foreground hover:text-destructive transition-colors font-medium"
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
            * يُسجَّل الحضور تلقائياً عند اعتماد إنجاز الحصة من صفحة المقابلة.
          </p>
        </div>
      </OdooSheet>

      {/* Archive Group Confirm Dialog */}
      <OdooConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        variant="danger"
        title="أرشفة هذا الفوج"
        description="هل أنت متأكد من رغبتك في أرشفة هذا الفوج؟ لن يظهر في القوائم النشطة بعد الآن."
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchive}
      />

      {/* Remove Member Confirm Dialog */}
      <OdooConfirmDialog
        open={removeStudentId !== null}
        onOpenChange={(open) => !open && setRemoveStudentId(null)}
        variant="warning"
        title="إخراج التلميذ من الفوج"
        description={`هل أنت متأكد من رغبتك في إخراج التلميذ «${studentToRemove?.fullName ?? ''}» من هذا الفوج؟`}
        confirmLabel="إخراج التلميذ"
        onConfirm={handleRemoveMember}
      />
    </div>
  );
}
