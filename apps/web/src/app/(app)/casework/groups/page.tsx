'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ClassRow, type DiagnosisView, type GroupRow, type GroupView, type StudentRow, formatClassCodeAr } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { apiFetch } from '@/lib/api';

const SOURCE_AR: Record<GroupRow['source'], string> = {
  CLASS: 'من قسم',
  LIST: 'قائمة',
  DIAGNOSIS: 'من تشخيص',
  ANALYSIS: 'من تحليل',
};

type Mode = 'CLASS' | 'LIST' | 'DIAGNOSIS';

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<Mode>('CLASS');
  const [nameAr, setNameAr] = useState('');
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [studentsList, setStudentsList] = useState<StudentRow[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [classIds, setClassIds] = useState<number[]>([]);
  const [studentIds, setStudentIds] = useState<number[]>([]);
  const [diagnosisId, setDiagnosisId] = useState<number | ''>('');
  const [q, setQ] = useState('');

  useEffect(() => {
    apiFetch<GroupRow[]>('/groups')
      .then(setGroups)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, []);

  useEffect(() => {
    if (!creating) return;
    if (mode === 'CLASS')
      apiFetch<ClassRow[]>('/classes')
        .then(setClasses)
        .catch(() => undefined);
    if (mode === 'DIAGNOSIS')
      apiFetch<DiagnosisView[]>('/diagnoses')
        .then(setDiagnoses)
        .catch(() => undefined);
    if (mode === 'LIST') {
      apiFetch<{ items: StudentRow[] }>(
        `/students?status=ACTIVE&limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`,
      )
        .then((r) => setStudentsList(r.items))
        .catch(() => undefined);
    }
  }, [creating, mode, q]);

  const toggle = (list: number[], set: (v: number[]) => void, id: number) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body =
      mode === 'CLASS'
        ? { source: mode, nameAr, classIds }
        : mode === 'LIST'
          ? { source: mode, nameAr, studentIds }
          : { source: mode, nameAr, diagnosisId };
    try {
      const g = await apiFetch<GroupView>('/groups', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      router.push(`/casework/groups/${g.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر إنشاء الفوج.');
    }
  };

  return (
    <div className="space-y-4">
      <ControlPanel
        breadcrumbs={[
          { label: 'الإرشاد' },
          { label: 'أفواج الإرشاد' },
        ]}
        primaryAction={{
          label: '+ فوج جديد',
          onClick: () => setCreating(true),
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href="/casework/interviews"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              المقابلات
            </Link>
            <Link
              href="/casework/follow-ups"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              المتابعات
            </Link>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive"
        >
          {error}
        </div>
      )}

      {creating && (
        <form onSubmit={submit} className="p-5 border border-border rounded-xl bg-card space-y-4 shadow-2xs">
          <h2 className="font-bold text-foreground">فوج جديد</h2>
          <label className="block text-sm text-foreground">
            اسم الفوج
            <input
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <div className="flex bg-muted/60 p-1 rounded-lg border border-border w-fit" role="tablist">
            {(['CLASS', 'LIST', 'DIAGNOSIS'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 text-sm rounded-md font-medium transition-colors ${
                  mode === m
                    ? 'bg-background shadow-xs text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {m === 'CLASS' ? 'من قسم' : m === 'LIST' ? 'اختيار التلاميذ' : 'من تشخيص'}
              </button>
            ))}
          </div>

          {mode === 'CLASS' && (
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => (
                <label
                  key={c.id}
                  className="flex items-center gap-1 px-2 py-1 border border-border rounded-md text-sm bg-background hover:bg-muted/40 transition-colors cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={classIds.includes(c.id)}
                    onChange={() => toggle(classIds, setClassIds, c.id)}
                  />
                  {formatClassCodeAr(c.code)}
                </label>
              ))}
              {classes.length === 0 && (
                <p className="text-sm text-muted-foreground">لا توجد أقسام.</p>
              )}
            </div>
          )}
          {mode === 'LIST' && (
            <div className="space-y-2">
              <input
                placeholder="بحث بالاسم"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <div className="max-h-64 overflow-y-auto border border-border rounded-lg divide-y divide-border bg-background">
                {studentsList.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 p-2 text-sm hover:bg-muted/40 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={studentIds.includes(s.id)}
                      onChange={() => toggle(studentIds, setStudentIds, s.id)}
                    />
                    {s.fullName}
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{studentIds.length} مختار</p>
            </div>
          )}
          {mode === 'DIAGNOSIS' && (
            <label className="block text-sm text-foreground">
              التشخيص (التلاميذ الذين آخر مقابلة منجزة لهم هذا العام بهذا التشخيص)
              <select
                required
                value={diagnosisId}
                onChange={(e) => setDiagnosisId(Number(e.target.value) || '')}
                className="block w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">—</option>
                {diagnoses.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.categoryAr} — {d.titleAr}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="rounded-md border border-input px-4 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              إنشاء
            </button>
          </div>
        </form>
      )}

      {groups.length === 0 ? (
        <OdooEmptyState
          title="لا توجد أفواج بعد"
          description="أنشئ فوجًا جديدًا لتجميع التلاميذ حسب القسم أو التشخيص أو قائمة مخصصة."
          actionLabel="+ فوج جديد"
          onAction={() => setCreating(true)}
        />
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/casework/groups/${g.id}`}
                className="block p-4 border border-border rounded-xl bg-card hover:border-primary/50 transition-colors shadow-2xs"
              >
                <div className="font-semibold text-foreground">{g.nameAr}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {SOURCE_AR[g.source]} · {g.membersCount} تلميذ · {g.sessionsCount} حصة
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
