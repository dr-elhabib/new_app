'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Inbox,
  LayoutGrid,
  Save,
} from 'lucide-react';
import {
  type ClassRow,
  type GradeGrid,
  type GradeTerm,
  Term,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { gradesService } from '@/services/grades.service';
import { GradeGridLegend } from './GradeGridLegend';
import { GradeGridTable } from './GradeGridTable';
import { useGradeEdits } from './use-grade-edits';

function GradeGridContent() {
  const router = useRouter();
  const pathname = usePathname() ?? '/data/grades/grid';
  const searchParams = useSearchParams();

  const classIdParam = searchParams?.get('classId');
  const termParam = searchParams?.get('term') as GradeTerm | null;

  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<number | ''>(
    classIdParam ? Number(classIdParam) : '',
  );
  const [selectedTerm, setSelectedTerm] = useState<GradeTerm>(
    termParam && Object.values(Term).includes(termParam) ? termParam : Term.T1,
  );

  const [gridData, setGridData] = useState<GradeGrid | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const edits = useGradeEdits();
  const { dirtyCount, reset: resetEdits } = edits;

  const updateUrl = useCallback(
    (updates: { classId?: string; term?: string }) => {
      const sp = new URLSearchParams(searchParams?.toString() ?? '');
      if ('classId' in updates) {
        if (updates.classId) sp.set('classId', updates.classId);
        else sp.delete('classId');
      }
      if ('term' in updates) {
        if (updates.term) sp.set('term', updates.term);
        else sp.delete('term');
      }
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  // Load classes once on mount (StrictMode-safe)
  useEffect(() => {
    let active = true;
    setClassesLoading(true);
    classesService
      .list()
      .then((data) => {
        if (active) setClassesList(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setMsg({
            type: 'err',
            text: err instanceof Error ? err.message : 'فشل تحميل قائمة الأقسام.',
          });
        }
      })
      .finally(() => {
        if (active) setClassesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Select the first class by default once classes load if none is in URL
  useEffect(() => {
    if (classesList.length > 0 && selectedClassId === '' && !classIdParam) {
      const initialId = classesList[0]!.id;
      setSelectedClassId(initialId);
      updateUrl({ classId: String(initialId) });
    }
  }, [classesList, selectedClassId, classIdParam, updateUrl]);

  const loadGrid = useCallback(() => {
    if (!selectedClassId) return;
    setLoading(true);
    setMsg(null);
    resetEdits();

    gradesService
      .grid(selectedClassId, selectedTerm)
      .then((data) => setGridData(data))
      .catch((err: unknown) => {
        setGridData(null);
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل كشف النقاط.',
        });
      })
      .finally(() => setLoading(false));
  }, [selectedClassId, selectedTerm]);

  useEffect(() => {
    loadGrid();
  }, [loadGrid]);

  const saveBatch = async () => {
    if (dirtyCount === 0) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await gradesService.saveBatch(edits.batch(selectedTerm));
      setMsg({ type: 'ok', text: `تم حفظ ${res?.updated ?? dirtyCount} تعديل بنجاح.` });
      resetEdits();
      loadGrid();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ التعديلات.',
      });
    } finally {
      setSaving(false);
    }
  };

  // Cheap (students × subjects): computed on each render, no memo needed.
  const { recordedCount, totalPossible, overallClassAverage } = (() => {
    if (!gridData || gridData.rows.length === 0) {
      return { recordedCount: 0, totalPossible: 0, overallClassAverage: null };
    }
    const total = gridData.rows.length * gridData.subjects.length;
    let recorded = 0;
    const studentAverages: number[] = [];

    for (const row of gridData.rows) {
      const avg = edits.resolvedAverage(row, gridData.subjects).value;
      if (avg !== null) studentAverages.push(avg);

      for (const sub of gridData.subjects) {
        const { mark, isAbsent } = edits.effectiveMark(row, sub.code);
        if (isAbsent || mark !== null) recorded += 1;
      }
    }

    const overall =
      studentAverages.length > 0
        ? studentAverages.reduce((sum, a) => sum + a, 0) / studentAverages.length
        : null;

    return { recordedCount: recorded, totalPossible: total, overallClassAverage: overall };
  })();

  const exportCsv = () => {
    if (!gridData || gridData.rows.length === 0) return;
    const currentClass = classesList.find((c) => c.id === selectedClassId);
    const className = currentClass ? formatClassCodeAr(currentClass.code) : 'القسم';

    const header = [
      'التلميذ',
      ...gridData.subjects.map((s) => s.nameAr),
      'المعدل',
    ];

    const lines = [
      header,
      ...gridData.rows.map((row) => {
        const avg = edits.resolvedAverage(row, gridData.subjects).value;
        return [
          row.fullName,
          ...gridData.subjects.map((s) => edits.cellValue(row, s.code) || '--'),
          avg !== null ? avg.toFixed(2) : '--',
        ];
      }),
    ];

    const csv = lines
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grades-${className}-${selectedTerm}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[
          { label: 'تسجيل بيانات' },
          { label: 'النقاط', href: '/data/grades' },
          { label: 'جدول النقاط العام' },
        ]}
        title="جدول النقاط العام"
        subtitle="عرض ورصد نقاط المواد، تعديل العلامات، وحساب المعدلات الفردية ومعدل القسم آلياً."
        actions={
          <>
            <Link
              href="/data/grades"
              className="h-9 px-3.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-2xs transition-colors"
            >
              <LayoutGrid className="size-4 text-slate-500" aria-hidden="true" />
              <span>لوحة اكتمال النقاط</span>
            </Link>

            <Link
              href="/data/grades/import"
              className="h-9 px-3.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-2xs transition-colors"
            >
              <FileSpreadsheet className="size-4 text-emerald-600" aria-hidden="true" />
              <span>استيراد كشف النقاط (إكسل)</span>
            </Link>

            <Button
              onClick={saveBatch}
              disabled={saving || dirtyCount === 0}
              className={cn(
                'h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors',
                dirtyCount > 0
                  ? 'bg-[#1E293B] hover:bg-[#0F172A] text-white'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed hover:bg-slate-200',
              )}
            >
              <Save className="size-4" aria-hidden="true" />
              <span>{saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}</span>
            </Button>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      {/* Unified Card enclosing Toolbar and Grade Grid Table */}
      <ListPage.Card>
        <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">القسم:</span>
              <div className="relative">
                <select
                  aria-label="اختيار القسم"
                  value={selectedClassId}
                  disabled={classesLoading || classesList.length === 0}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : '';
                    setSelectedClassId(val);
                    updateUrl({ classId: val ? String(val) : undefined });
                  }}
                  className="appearance-none h-9 ps-3 pe-8 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {classesList.length === 0 ? (
                    <option value="">لا توجد أقسام</option>
                  ) : (
                    classesList.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {formatClassCodeAr(cls.code)} ({cls.code})
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 size-4 text-slate-400"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">الفصل:</span>
              <div
                role="group"
                aria-label="اختيار الفصل"
                className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60"
              >
                {[
                  { key: Term.T1, label: 'الفصل الأول' },
                  { key: Term.T2, label: 'الفصل الثاني' },
                  { key: Term.T3, label: 'الفصل الثالث' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={selectedTerm === t.key}
                    onClick={() => {
                      setSelectedTerm(t.key);
                      updateUrl({ term: t.key });
                    }}
                    className={cn(
                      'px-3 py-1 text-xs font-semibold rounded-lg transition-colors',
                      selectedTerm === t.key
                        ? 'bg-[#1E293B] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={!gridData || gridData.rows.length === 0}
              className="size-9 p-0 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50"
              title="تصدير كشف النقاط"
              aria-label="تصدير كشف النقاط"
            >
              <Download className="size-4" aria-hidden="true" />
            </Button>

            {dirtyCount === 0 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span>جميع التغييرات محفوظة</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span>لديك {dirtyCount} تعديل غير محفوظ</span>
              </span>
            )}

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
              <CheckCircle2 className="size-3.5 text-slate-500" aria-hidden="true" />
              <span>
                تم رصد {recordedCount} / {totalPossible} علامة
              </span>
            </span>
          </div>
        </div>

        {loading || (classesLoading && !gridData) ? (
          <div className="p-6 space-y-3" aria-busy="true">
            <span className="sr-only">جاري تحميل النقاط…</span>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} aria-hidden="true" className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : !gridData || gridData.rows.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <span className="size-10 rounded-full bg-slate-100 text-slate-400 inline-flex items-center justify-center">
              <Inbox aria-hidden="true" className="size-5" />
            </span>
            <p className="text-sm font-semibold text-slate-700">
              لا توجد نقاط مسجلة لهذا القسم في هذا الفصل.
            </p>
            <p className="text-xs text-slate-400">
              يمكنك استيراد النقاط عبر زر «استيراد كشف النقاط (إكسل)» أعلاه.
            </p>
          </div>
        ) : (
          <>
            <GradeGridTable grid={gridData} edits={edits} classAverage={overallClassAverage} />

            <GradeGridLegend />
          </>
        )}
      </ListPage.Card>
    </ListPage>
  );
}

export default function GradeGridPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-slate-500 text-sm">
          جاري تحميل كشف النقاط…
        </div>
      }
    >
      <GradeGridContent />
    </Suspense>
  );
}
