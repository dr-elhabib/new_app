'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ClassRow, DiagnosisView, GroupRow, GroupView, StudentRow } from '@oriachad/shared';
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
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">أفواج الإرشاد</h1>
          <p className="text-sm mt-1">
            <Link href="/casework/interviews" className="underline">
              المقابلات
            </Link>{' '}
            ·{' '}
            <Link href="/casework/follow-ups" className="underline">
              المتابعات
            </Link>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
        >
          + فوج جديد
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-md text-sm border bg-destructive/10 text-destructive">
          {error}
        </div>
      )}

      {creating && (
        <form onSubmit={submit} className="p-5 border rounded-lg bg-card space-y-4">
          <h2 className="font-bold">فوج جديد</h2>
          <label className="block text-sm">
            اسم الفوج
            <input
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              className="block w-full mt-1 border rounded p-2 bg-background"
            />
          </label>
          <div className="flex border rounded-md overflow-hidden text-sm w-fit" role="tablist">
            {(['CLASS', 'LIST', 'DIAGNOSIS'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={`px-3 py-2 ${mode === m ? 'bg-muted font-semibold' : ''}`}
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
                  className="flex items-center gap-1 px-2 py-1 border rounded text-sm"
                >
                  <input
                    type="checkbox"
                    checked={classIds.includes(c.id)}
                    onChange={() => toggle(classIds, setClassIds, c.id)}
                  />
                  {c.code}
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
                className="border rounded p-2 text-sm bg-background w-full"
              />
              <div className="max-h-64 overflow-y-auto border rounded divide-y">
                {studentsList.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 p-2 text-sm">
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
            <label className="block text-sm">
              التشخيص (التلاميذ الذين آخر مقابلة منجزة لهم هذا العام بهذا التشخيص)
              <select
                required
                value={diagnosisId}
                onChange={(e) => setDiagnosisId(Number(e.target.value) || '')}
                className="block w-full mt-1 border rounded p-2 bg-background"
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
              className="px-3 py-1.5 border rounded text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm"
            >
              إنشاء
            </button>
          </div>
        </form>
      )}

      {groups.length === 0 ? (
        <p className="p-10 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          لا توجد أفواج بعد.
        </p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/casework/groups/${g.id}`}
                className="block p-4 border rounded-lg bg-card hover:bg-muted/40"
              >
                <div className="font-semibold">{g.nameAr}</div>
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
