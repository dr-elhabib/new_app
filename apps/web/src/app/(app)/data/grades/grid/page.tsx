'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  type BatchAverageChange,
  type BatchGradeChange,
  type ClassRow,
  type GradeGrid,
  type GradeGridRow,
  type GradeTerm,
  Term,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { OdooAvatar } from '@/components/odoo/widgets';
import { cn } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { gradesService } from '@/services/grades.service';
import { AverageCell } from './AverageCell';
import {
  computeSubjectAverage,
  type DirtyAverageEntry,
  type DirtyMarkEntry,
  markKey,
  resolveEffectiveMark,
  resolveRowAverage,
} from './grid-averages';

const PARTIAL_DECIMAL_RE = /^\d{0,2}([.,]\d{0,2})?$/;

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

  const [dirtyMarks, setDirtyMarks] = useState<Map<string, DirtyMarkEntry>>(new Map());
  const [dirtyAverages, setDirtyAverages] = useState<Map<number, DirtyAverageEntry>>(new Map());
  const dirtyCount = dirtyMarks.size + dirtyAverages.size;
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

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
    setDirtyMarks(new Map());
    setDirtyAverages(new Map());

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

  const handleCellChange = (studentId: number, subjectCode: string, valueStr: string) => {
    const key = `${studentId}-${subjectCode}`;
    const clean = valueStr.trim();

    let mark: number | null = null;
    let isAbsent = false;

    if (clean === 'غ' || clean.toLowerCase() === 'abs') {
      isAbsent = true;
    } else if (clean === '' || clean === '--') {
      mark = null;
    } else {
      if (!PARTIAL_DECIMAL_RE.test(clean)) return;
      const num = Number(clean.replace(',', '.'));
      if (Number.isNaN(num) || num < 0 || num > 20) return;
      mark = num;
    }

    setDirtyMarks((prev) => {
      const next = new Map(prev);
      next.set(key, { studentId, subjectCode, mark, isAbsent, rawInput: valueStr });
      return next;
    });
  };

  const handleCellBlur = (studentId: number, subjectCode: string) => {
    const key = `${studentId}-${subjectCode}`;
    setDirtyMarks((prev) => {
      const entry = prev.get(key);
      if (!entry || entry.rawInput === undefined) return prev;
      const next = new Map(prev);
      next.set(key, {
        studentId: entry.studentId,
        subjectCode: entry.subjectCode,
        mark: entry.mark,
        isAbsent: entry.isAbsent,
      });
      return next;
    });
  };

  const handleAverageChange = (studentId: number, valueStr: string) => {
    const clean = valueStr.trim();
    let value: number | null = null;
    if (clean !== '' && clean !== '--') {
      if (!PARTIAL_DECIMAL_RE.test(clean)) return;
      const num = Number(clean.replace(',', '.'));
      if (Number.isNaN(num) || num < 0 || num > 20) return;
      value = num;
    }
    setDirtyAverages((prev) => new Map(prev).set(studentId, { value, rawInput: valueStr }));
  };

  const handleAverageBlur = (studentId: number) => {
    setDirtyAverages((prev) => {
      const entry = prev.get(studentId);
      if (!entry || entry.rawInput === undefined) return prev;
      return new Map(prev).set(studentId, { value: entry.value });
    });
  };

  const getAverageInput = (row: GradeGridRow): string => {
    const dirty = dirtyAverages.get(row.studentId);
    if (dirty) return dirty.rawInput ?? (dirty.value !== null ? String(dirty.value) : '');
    return row.average ? String(row.average.value) : '';
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    subIndex: number,
  ) => {
    if (!gridData) return;
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextRow = rowIndex + 1;
      if (nextRow < gridData.rows.length) {
        const nextInput = inputRefs.current.get(`${nextRow}-${subIndex}`);
        nextInput?.focus();
        nextInput?.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevRow = rowIndex - 1;
      if (prevRow >= 0) {
        const prevInput = inputRefs.current.get(`${prevRow}-${subIndex}`);
        prevInput?.focus();
        prevInput?.select();
      }
    }
  };

  const saveBatch = async () => {
    if (dirtyCount === 0) return;
    setSaving(true);
    setMsg(null);

    const changes: BatchGradeChange[] = Array.from(dirtyMarks.values()).map(
      ({ studentId, subjectCode, mark, isAbsent }) => ({
        studentId,
        subjectCode,
        mark,
        isAbsent,
      }),
    );
    const averages: BatchAverageChange[] = Array.from(dirtyAverages, ([studentId, { value }]) => ({
      studentId,
      value,
    }));
    try {
      const res = await gradesService.saveBatch({ term: selectedTerm, changes, averages });
      setMsg({ type: 'ok', text: `تم حفظ ${res?.updated ?? dirtyCount} تعديل بنجاح.` });
      setDirtyMarks(new Map());
      setDirtyAverages(new Map());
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

  const getCellValue = useCallback(
    (row: GradeGridRow, subCode: string): string => {
      const dirty = dirtyMarks.get(markKey(row.studentId, subCode));
      if (dirty) {
        if (dirty.rawInput !== undefined) return dirty.rawInput;
        if (dirty.isAbsent) return 'غ';
        return dirty.mark !== null ? String(dirty.mark) : '';
      }

      const val = row.marks[subCode];
      if (val === 'ABS') return 'غ';
      if (val !== null && val !== undefined) return String(val);
      return '';
    },
    [dirtyMarks],
  );

  const { recordedCount, totalPossible, overallClassAverage } = useMemo(() => {
    if (!gridData || gridData.rows.length === 0) {
      return { recordedCount: 0, totalPossible: 0, overallClassAverage: null };
    }
    const total = gridData.rows.length * gridData.subjects.length;
    let recorded = 0;
    const studentAverages: number[] = [];

    for (const row of gridData.rows) {
      const avg = resolveRowAverage(row, gridData.subjects, dirtyMarks, dirtyAverages).value;
      if (avg !== null) studentAverages.push(avg);

      for (const sub of gridData.subjects) {
        const { mark, isAbsent } = resolveEffectiveMark(row, sub.code, dirtyMarks);
        if (isAbsent || mark !== null) recorded += 1;
      }
    }

    const overall =
      studentAverages.length > 0
        ? studentAverages.reduce((sum, a) => sum + a, 0) / studentAverages.length
        : null;

    return { recordedCount: recorded, totalPossible: total, overallClassAverage: overall };
  }, [gridData, dirtyMarks, dirtyAverages]);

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
        const avg = resolveRowAverage(row, gridData.subjects, dirtyMarks, dirtyAverages).value;
        return [
          row.fullName,
          ...gridData.subjects.map((s) => getCellValue(row, s.code) || '--'),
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
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start text-xs">
                <thead className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600">
                  <tr>
                    <th className="sticky start-0 z-20 bg-slate-50 px-3 py-2.5 text-start font-bold text-slate-700 border-e border-slate-200 whitespace-nowrap min-w-[150px]">
                      التلميذ
                    </th>

                    {gridData.subjects.map((sub) => (
                      <th
                        key={sub.code}
                        className="px-1.5 py-2 text-center border-e border-slate-200/50 min-w-[54px]"
                      >
                        <div className="font-bold text-slate-800 text-[11px] leading-tight">
                          {sub.nameAr}
                        </div>
                        <div className="text-[10px] text-slate-400 font-normal mt-0.5 tabular-nums">
                          م: {sub.coefficient ?? 1}
                        </div>
                      </th>
                    ))}

                    <th className="px-2 py-2 text-center font-bold text-slate-700 whitespace-nowrap min-w-[72px]">
                      <div>المعدل</div>
                      <div className="text-[10px] text-slate-400 font-normal mt-0.5">الفصلي</div>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 bg-white">
                  {gridData.rows.map((row, rIdx) => {
                    const resolved = resolveRowAverage(
                      row,
                      gridData.subjects,
                      dirtyMarks,
                      dirtyAverages,
                    );
                    return (
                      <tr key={row.studentId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="sticky start-0 z-10 bg-white hover:bg-slate-50/60 px-3 py-1.5 text-start font-bold text-slate-800 border-e border-slate-200 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <OdooAvatar name={row.fullName} size="sm" />
                            <Link
                              href={`/data/students/${row.studentId}`}
                              className="hover:text-primary transition-colors text-xs font-bold text-slate-900 truncate max-w-[140px]"
                              title={row.fullName}
                            >
                              {row.fullName}
                            </Link>
                          </div>
                        </td>

                        {gridData.subjects.map((sub, sIdx) => {
                          const val = getCellValue(row, sub.code);
                          const isDirty = dirtyMarks.has(markKey(row.studentId, sub.code));
                          const num = val === '' || val === 'غ' ? null : Number(val.replace(',', '.'));
                          const isFailing = num !== null && !Number.isNaN(num) && num < 10;

                          return (
                            <td
                              key={sub.code}
                              className="p-1 text-center border-e border-slate-200/40"
                            >
                              <input
                                ref={(el) => {
                                  if (el) inputRefs.current.set(`${rIdx}-${sIdx}`, el);
                                  else inputRefs.current.delete(`${rIdx}-${sIdx}`);
                                }}
                                type="text"
                                inputMode="decimal"
                                aria-label={`علامة ${row.fullName} في ${sub.nameAr}`}
                                value={val}
                                placeholder="--"
                                onKeyDown={(e) => handleKeyDown(e, rIdx, sIdx)}
                                onChange={(e) =>
                                  handleCellChange(row.studentId, sub.code, e.target.value)
                                }
                                onBlur={() => handleCellBlur(row.studentId, sub.code)}
                                className={cn(
                                  'w-11 h-7 text-center text-xs font-semibold rounded-md transition-colors focus:bg-white focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
                                  isDirty
                                    ? 'bg-amber-50 text-amber-900 border border-amber-300 font-bold focus-visible:ring-amber-400'
                                    : val === 'غ'
                                      ? 'bg-rose-50 text-rose-700 font-bold border border-rose-200 focus-visible:ring-rose-300'
                                      : isFailing
                                        ? 'bg-rose-50/70 text-rose-600 font-semibold border border-rose-200/90 focus-visible:ring-rose-300'
                                        : val === ''
                                          ? 'bg-transparent text-slate-300 border border-transparent hover:border-slate-200 focus-visible:border-brand focus-visible:ring-brand/15'
                                          : 'bg-transparent text-slate-800 font-semibold border border-transparent hover:border-slate-200 focus-visible:border-brand focus-visible:ring-brand/15',
                                )}
                              />
                            </td>
                          );
                        })}

                        <AverageCell
                          studentName={row.fullName}
                          inputValue={getAverageInput(row)}
                          isDirty={dirtyAverages.has(row.studentId)}
                          resolved={resolved}
                          missingSubjectNames={resolved.computed.missingSubjects.map(
                            (code) => gridData.subjects.find((sub) => sub.code === code)?.nameAr ?? code,
                          )}
                          onChange={(value) => handleAverageChange(row.studentId, value)}
                          onBlur={() => handleAverageBlur(row.studentId)}
                        />
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot className="border-t border-slate-200 bg-slate-50/90 font-bold text-xs text-slate-800">
                  <tr>
                    <td className="sticky start-0 z-10 bg-slate-50/90 px-3 py-2.5 text-start border-e border-slate-200 whitespace-nowrap">
                      معدل القسم
                    </td>

                    {gridData.subjects.map((sub) => {
                      const subAvg = computeSubjectAverage(gridData.rows, sub.code, dirtyMarks);
                      const isSubFailing = subAvg !== null && subAvg < 10;
                      return (
                        <td
                          key={sub.code}
                          className={cn(
                            'px-1.5 py-2.5 text-center tabular-nums whitespace-nowrap border-e border-slate-200/40',
                            isSubFailing ? 'text-rose-600' : 'text-slate-800',
                          )}
                        >
                          {subAvg !== null ? subAvg.toFixed(2) : '--'}
                        </td>
                      );
                    })}

                    <td className="px-2 py-2.5 text-center tabular-nums whitespace-nowrap font-bold text-slate-900">
                      {overallClassAverage !== null ? overallClassAverage.toFixed(2) : '--'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50/60 border-t border-slate-100 text-xs text-slate-500">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block size-3.5 rounded border border-rose-300 bg-rose-50" />
                  <span>أقل من 10</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-block size-3.5 rounded border border-emerald-300 bg-emerald-50" />
                  <span>معدل مقبول (≥ 10)</span>
                </div>
                <span>
                  المعدل الفصلي الرسمي يُستورد من كشف الرقمنة أو يُكتب يدويًا؛ إن غاب يُحسب من
                  العلامات والمعاملات
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-slate-400">
                <span>استخدم</span>
                <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 text-slate-700 rounded shadow-2xs">
                  Enter
                </kbd>
                <span>للانتقال للتلميذ التالي أو</span>
                <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-white border border-slate-300 text-slate-700 rounded shadow-2xs">
                  Tab
                </kbd>
                <span>للمادة التالية · العلامات من 20</span>
              </div>
            </div>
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
