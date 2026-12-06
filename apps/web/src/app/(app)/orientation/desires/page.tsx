'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  LayoutGrid,
  Search,
  Table2,
  Users,
} from 'lucide-react';
import {
  type ClassDesiresResponse,
  type ClassRow,
  formatClassCodeAr,
  SchoolType,
} from '@oriachad/shared';
import { ListPage, ListPageKpiCard, ListPageKpiRow } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { downloadBlob } from '@/lib/print-pdf';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { desiresService } from '@/services/desires.service';

const ORIENTATION_LEVELS = new Set(['4AM', '1AS']);

interface ClassSummary {
  classRow: ClassRow;
  desires: ClassDesiresResponse;
  filled: number;
  total: number;
  pct: number;
  remaining: number;
  firstChoiceCounts: Array<{ nameAr: string; count: number }>;
}

export default function DesiresOverviewPage() {
  const { session } = useSession();
  const schoolType = session?.user?.schoolType ?? null;
  const [summaries, setSummaries] = useState<ClassSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setMsg(null);
    try {
      const allClasses = await classesService.list();
      const targetLevel =
        schoolType === SchoolType.MIDDLE
          ? '4AM'
          : schoolType === SchoolType.SECONDARY
            ? '1AS'
            : null;
      const eligible = allClasses.filter((c) =>
        targetLevel ? c.level === targetLevel : ORIENTATION_LEVELS.has(c.level),
      );
      const results = await Promise.all(
        eligible.map(async (classRow) => {
          const desires = await desiresService.getClassDesires(classRow.id);
          const total = desires.students.length;
          const counts = new Map<number, number>();
          let filled = 0;
          for (const st of desires.students) {
            const first = st.wishes.find((w) => w.rank === 1);
            if (first) {
              filled += 1;
              counts.set(first.optionId, (counts.get(first.optionId) ?? 0) + 1);
            }
          }
          const pct = total > 0 ? Math.round((filled / total) * 100) : 0;
          const firstChoiceCounts = desires.allowedOptions
            .map((opt) => ({ nameAr: opt.nameAr, count: counts.get(opt.id) ?? 0 }))
            .filter((x) => x.count > 0);

          return {
            classRow,
            desires,
            filled,
            total,
            pct,
            remaining: Math.max(0, total - filled),
            firstChoiceCounts,
          };
        }),
      );
      setSummaries(results);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل لوحة اكتمال الرغبات.',
      });
    } finally {
      setLoading(false);
    }
  }, [schoolType]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleExportAllTemplates = async () => {
    if (summaries.length === 0) return;
    setExporting(true);
    try {
      for (const s of summaries) {
        const blob = await desiresService.downloadTemplate(s.classRow.id);
        downloadBlob(blob, `desires-${s.desires.classCode}.xlsx`);
      }
      setMsg({ type: 'ok', text: 'تم تصدير قوالب Excel للأقسام بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تصدير قوالب Excel.',
      });
    } finally {
      setExporting(false);
    }
  };

  const totals = useMemo(() => {
    const totalStudents = summaries.reduce((sum, s) => sum + s.total, 0);
    const totalFilled = summaries.reduce((sum, s) => sum + s.filled, 0);
    const pct = totalStudents > 0 ? Math.round((totalFilled / totalStudents) * 100) : 0;
    const completedClasses = summaries.filter((s) => s.total > 0 && s.filled === s.total).length;
    const incompleteClasses = summaries.length - completedClasses;
    return {
      totalStudents,
      totalFilled,
      remaining: Math.max(0, totalStudents - totalFilled),
      pct,
      completedClasses,
      incompleteClasses,
    };
  }, [summaries]);

  const filterOptions = useMemo(() => {
    if (schoolType === SchoolType.MIDDLE) {
      return [
        { key: 'ALL', label: 'الكل' },
        { key: 'INCOMPLETE', label: 'قيد الإنجاز / ناقصة' },
        { key: 'COMPLETE', label: 'مكتملة' },
      ];
    }
    if (schoolType === SchoolType.SECONDARY) {
      return [
        { key: 'ALL', label: 'الكل' },
        { key: 'STREAM:ST', label: 'جذع مشترك علوم وتكنولوجيا' },
        { key: 'STREAM:L', label: 'جذع مشترك آداب' },
      ];
    }
    return [
      { key: 'ALL', label: 'الكل' },
      { key: '4AM', label: 'رابعة متوسط (4AM)' },
      { key: '1AS', label: 'أولى ثانوي (1AS)' },
    ];
  }, [schoolType]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter((s) => {
      if (groupFilter === 'COMPLETE' && !(s.total > 0 && s.filled === s.total)) return false;
      if (groupFilter === 'INCOMPLETE' && s.total > 0 && s.filled === s.total) return false;
      if (groupFilter.startsWith('STREAM:')) {
        const stream = groupFilter.slice('STREAM:'.length);
        if (!s.classRow.code.includes(`-${stream}`)) return false;
      } else if (groupFilter === '4AM' || groupFilter === '1AS') {
        if (s.classRow.level !== groupFilter) return false;
      }
      if (!q) return true;
      const label = formatClassCodeAr(s.classRow.code).toLowerCase();
      return label.includes(q) || s.classRow.code.toLowerCase().includes(q);
    });
  }, [summaries, groupFilter, searchQuery]);

  const subtitle =
    schoolType === SchoolType.MIDDLE
      ? 'متابعة حجز رغبات التلاميذ لأقسام السنة الرابعة متوسط'
      : schoolType === SchoolType.SECONDARY
        ? 'متابعة حجز رغبات التلاميذ لأقسام السنة الأولى ثانوي'
        : 'متابعة حجز رغبات التلاميذ لأقسام السنة الرابعة متوسط والأولى ثانوي';

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'تسجيل بيانات' }, { label: 'رغبات التلاميذ' }]}
        title="لوحة اكتمال رغبات التلاميذ"
        subtitle={subtitle}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleExportAllTemplates}
              disabled={loading || exporting || summaries.length === 0}
              className="h-9 gap-1.5 rounded-xl text-xs"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>{exporting ? 'جارٍ التصدير...' : 'تصدير قوالب Excel'}</span>
            </Button>
            <Link
              href="/orientation/desires/entry"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1E293B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F172A]"
            >
              <Table2 className="size-3.5" aria-hidden="true" />
              <span>جدول إدخال الرغبات</span>
            </Link>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPageKpiRow columns={4}>
        <ListPageKpiCard
          label="التلاميذ المعنيون بالتوجيه"
          value={totals.totalStudents}
          hint={`${summaries.length} أقسام`}
          tone="sky"
          icon={<Users className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="إجمالي الرغبات المحجوزة"
          value={`${totals.totalFilled} من ${totals.totalStudents}`}
          hint={`${totals.pct}% مكتمل · ${totals.remaining} متبقي`}
          tone="emerald"
          icon={<LayoutGrid className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="أقسام مكتملة (100%)"
          value={totals.completedClasses}
          tone="emerald"
          icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="أقسام قيد الإدخال / ناقصة"
          value={totals.incompleteClasses}
          tone={totals.incompleteClasses > 0 ? 'amber' : 'slate'}
          icon={<Clock className="size-4" aria-hidden="true" />}
        />
      </ListPageKpiRow>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="تصفية الأقسام" className="inline-flex rounded-xl bg-slate-100 p-1">
            {filterOptions.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setGroupFilter(key)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  groupFilter === key
                    ? 'bg-[#1E293B] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم القسم..."
            aria-label="ابحث باسم القسم"
            className="h-9 w-56 sm:w-64 rounded-xl border border-slate-200 bg-white pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
      </div>

      {loading ? (
        <div aria-busy="true" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <span className="sr-only">جارٍ تحميل لوحة الاكتمال...</span>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} aria-hidden="true" className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <ListPage.Card className="p-8 text-center text-sm text-slate-500">
          لا توجد أقسام مطابقة للتصفية الحالية.
        </ListPage.Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const isComplete = item.total > 0 && item.filled === item.total;
            const isNotStarted = item.filled === 0;
            return (
              <ListPage.Card key={item.classRow.id} className="flex flex-col justify-between p-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-medium text-slate-400">
                        {item.classRow.code}
                      </span>
                      <h2 className="text-sm font-bold text-slate-900">
                        {formatClassCodeAr(item.classRow.code)}
                      </h2>
                    </div>
                    <span
                      className={cn(
                        'rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums',
                        isComplete
                          ? 'bg-emerald-50 text-emerald-700'
                          : isNotStarted
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800',
                      )}
                    >
                      {item.pct}%
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        'h-full rounded-full transition-[width]',
                        isComplete
                          ? 'bg-emerald-600'
                          : isNotStarted
                            ? 'bg-rose-400'
                            : 'bg-amber-500',
                      )}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">
                      تم الإدخال: <strong className="tabular-nums text-slate-900">{item.filled}</strong> من{' '}
                      <strong className="tabular-nums text-slate-900">{item.total}</strong> تلميذ
                    </span>
                    <span
                      className={cn(
                        'font-semibold',
                        isComplete
                          ? 'text-emerald-700'
                          : isNotStarted
                            ? 'text-rose-600'
                            : 'text-amber-700',
                      )}
                    >
                      {isComplete ? 'مكتمل' : isNotStarted ? 'لم يبدأ' : 'قيد الإنجاز'}
                    </span>
                  </div>

                  {item.firstChoiceCounts.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {item.firstChoiceCounts.map((c) => (
                        <span
                          key={c.nameAr}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          <span>{c.nameAr}</span>
                          <span className="font-bold tabular-nums text-slate-900">{c.count}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">لم يتم تسجيل أي رغبة لهذا القسم بعد</p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  {isComplete ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>تم حجز كافة الرغبات</span>
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'rounded-lg px-2 py-0.5 text-[11px] font-semibold',
                        isNotStarted ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800',
                      )}
                    >
                      {item.remaining} تلميذ متبقي
                    </span>
                  )}

                  <Link
                    href={`/orientation/desires/entry?classId=${item.classRow.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                  >
                    <span>{isComplete ? 'معاينة / تعديل' : 'إدخال الرغبات'}</span>
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </ListPage.Card>
            );
          })}
        </div>
      )}
    </ListPage>
  );
}
