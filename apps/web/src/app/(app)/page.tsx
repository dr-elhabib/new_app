'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  ProgramItemView,
  StudentSearchResult,
  TodayView,
} from '@oriachad/shared';
import { SetupWizard } from '@/components/home/SetupWizard';
import { apiFetch } from '@/lib/api';

const TERM_AR: Record<string, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
  ANNUAL: 'سنوي',
};

const INTERVIEW_STATUS_AR: Record<string, string> = {
  SCHEDULED: 'مبرمجة',
  DONE: 'منجزة',
  CANCELLED: 'ملغاة',
};

function TaskRow({ item }: { item: ProgramItemView }) {
  const pct = item.progress.total
    ? Math.round((item.progress.done / item.progress.total) * 100)
    : 0;
  return (
    <li>
      <Link
        href={`/program/tasks/${item.id}`}
        className="flex flex-wrap items-center justify-between gap-2 rounded-md p-2 hover:bg-muted/50"
      >
        <span className="text-sm font-medium">{item.titleAr}</span>
        <span className="text-xs text-muted-foreground" dir="ltr">
          {item.plannedStart} → {item.plannedEnd}
        </span>
        {item.progress.total > 0 && (
          <span className="text-xs text-muted-foreground">{pct}%</span>
        )}
      </Link>
    </li>
  );
}

export default function HomePage() {
  const [data, setData] = useState<TodayView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<StudentSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    apiFetch<TodayView>('/dashboard/today')
      .then(setData)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'فشل تحميل صفحة اليوم.'),
      );
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      apiFetch<StudentSearchResult[]>(
        `/students/search?q=${encodeURIComponent(term)}`,
      )
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  if (error) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-12 text-center text-sm text-muted-foreground">جاري التحميل...</div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-brand">اليوم</h1>
          <p className="mt-1 text-sm text-muted-foreground">{data.today}</p>
        </div>
        <Link href="/program/year" className="text-sm underline">
          برنامج السنة
        </Link>
      </div>

      <SetupWizard setup={data.setup} />

      <section className="rounded-xl border bg-card p-4">
        <label htmlFor="student-search" className="text-sm font-semibold">
          البحث عن تلميذ
        </label>
        <input
          id="student-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="الاسم أو رقم التعريف (حرفان على الأقل)"
          className="mt-2 w-full rounded-md border px-3 py-2 text-sm"
        />
        {searching && <p className="mt-2 text-xs text-muted-foreground">جاري البحث...</p>}
        {!searching && q.trim().length >= 2 && results.length === 0 && (
          <p className="mt-2 text-xs text-muted-foreground">لا توجد نتائج.</p>
        )}
        {results.length > 0 && (
          <ul className="mt-2 divide-y">
            {results.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/students/${s.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm hover:bg-muted/50"
                >
                  <span className="font-medium">{s.fullName}</span>
                  <span className="text-xs text-muted-foreground">
                    {s.classCode ?? 'بدون قسم'}
                    {s.matricule ? ` · ${s.matricule}` : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">مقابلات اليوم</h2>
            <span className="text-sm text-muted-foreground">{data.interviewsToday.length}</span>
          </div>
          {data.interviewsToday.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">لا توجد مقابلات اليوم.</p>
          ) : (
            <ul className="mt-2 divide-y">
              {data.interviewsToday.map((i) => (
                <li key={i.id}>
                  <Link
                    href={`/casework/interviews/${i.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm hover:bg-muted/50"
                  >
                    <span>{i.formattedNumber ?? `مقابلة ${i.number}`}</span>
                    <span className="text-xs text-muted-foreground">
                      {INTERVIEW_STATUS_AR[i.status] ?? i.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">مهام هذا الأسبوع</h2>
            <span className="text-sm text-muted-foreground">{data.tasksThisWeek.length}</span>
          </div>
          {data.tasksThisWeek.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">لا توجد مهام مبرمجة هذا الأسبوع.</p>
          ) : (
            <ul className="mt-2 divide-y">
              {data.tasksThisWeek.map((i) => (
                <TaskRow key={i.id} item={i} />
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-rose-700">مهام متأخرة</h2>
            <span className="text-sm text-muted-foreground">{data.overdueTasks.length}</span>
          </div>
          {data.overdueTasks.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">لا توجد مهام متأخرة.</p>
          ) : (
            <ul className="mt-2 divide-y">
              {data.overdueTasks.map((i) => (
                <TaskRow key={i.id} item={i} />
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">متابعات متوقفة</h2>
            <span className="text-sm text-muted-foreground">{data.staleFollowUps.length}</span>
          </div>
          {data.staleFollowUps.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">لا توجد متابعات متوقفة.</p>
          ) : (
            <ul className="mt-2 divide-y">
              {data.staleFollowUps.map((f) => (
                <li key={f.id}>
                  <Link
                    href={`/casework/follow-ups/${f.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm hover:bg-muted/50"
                  >
                    <span>
                      <span className="font-medium">{f.studentName}</span>
                      <span className="text-muted-foreground"> · {f.titleAr}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      آخر نشاط {f.lastActivityOn}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">اكتمال النقاط</h2>
          {data.gradeProgress ? (
            <Link href="/grades" className="text-sm underline">
              {TERM_AR[data.gradeProgress.term] ?? data.gradeProgress.term}
              {data.gradeProgress.locked ? ' · معتمد ومقفل' : ''}
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">لا توجد فصول دراسية بعد</span>
          )}
        </div>
        {data.gradeProgress && (
          <div className="mt-3">
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={data.gradeProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${data.gradeProgress.percent}%` }}
              />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.gradeProgress.percent}% مكتمل
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
