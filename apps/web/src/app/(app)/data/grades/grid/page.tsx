'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Save,
} from 'lucide-react';
import {
  type BatchGradeChange,
  type ClassRow,
  type GradeGrid,
  type GradeGridRow,
  type GradeTerm,
  Term,
  formatClassCodeAr,
  formatLevelAr,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { OdooAvatar } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

function GradeGridContent() {
  const router = useRouter();
  const pathname = usePathname() ?? '/data/grades/grid';
  const searchParams = useSearchParams();

  const classIdParam = searchParams?.get('classId');
  const termParam = searchParams?.get('term') as GradeTerm | null;

  const [classesList, setClassesList] = useState<ClassRow[]>([]);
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

  // Local edits tracking: key: `${studentId}-${subjectCode}` -> { mark: number | null, isAbsent: boolean }
  const [dirtyMarks, setDirtyMarks] = useState<
    Map<string, { studentId: number; subjectCode: string; mark: number | null; isAbsent: boolean }>
  >(new Map());

  // Input refs for keyboard navigation (Enter moves to next student row)
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  // Helper to sync URL params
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

  // Load classes
  useEffect(() => {
    apiFetch<ClassRow[]>('/classes')
      .then((data) => {
        setClassesList(data);
        if (data.length > 0 && selectedClassId === '') {
          const initialId = classIdParam ? Number(classIdParam) : data[0]!.id;
          setSelectedClassId(initialId);
          if (!classIdParam) {
            updateUrl({ classId: String(initialId) });
          }
        }
      })
      .catch(() => {});
  }, [selectedClassId, classIdParam, updateUrl]);

  // Load grid data
  const loadGrid = useCallback(() => {
    if (!selectedClassId) return;
    setLoading(true);
    setMsg(null);
    setDirtyMarks(new Map());

    apiFetch<GradeGrid>(`/grades?classId=${selectedClassId}&term=${selectedTerm}`)
      .then((data) => setGridData(data))
      .catch((err: unknown) => {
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
      const num = Number(clean.replace(',', '.'));
      if (!Number.isNaN(num) && num >= 0 && num <= 20) {
        mark = num;
      } else {
        // Invalid value
        return;
      }
    }

    const next = new Map(dirtyMarks);
    next.set(key, { studentId, subjectCode, mark, isAbsent });
    setDirtyMarks(next);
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
    if (dirtyMarks.size === 0) return;
    setSaving(true);
    setMsg(null);

    const changes: BatchGradeChange[] = Array.from(dirtyMarks.values());
    try {
      await apiFetch<{ updated: number }>('/grades/batch', {
        method: 'POST',
        body: JSON.stringify({
          term: selectedTerm,
          changes,
        }),
      });
      setMsg({ type: 'ok', text: `تم حفظ ${changes.length} علامة بنجاح.` });
      setDirtyMarks(new Map());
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

  const getCellValue = (studentId: number, subCode: string): string => {
    const key = `${studentId}-${subCode}`;
    const dirty = dirtyMarks.get(key);
    if (dirty) {
      if (dirty.isAbsent) return 'غ';
      return dirty.mark !== null ? String(dirty.mark) : '';
    }

    const row = gridData?.rows.find((r) => r.studentId === studentId);
    const val = row?.marks[subCode];
    if (val === 'ABS') return 'غ';
    if (val !== null && val !== undefined) return String(val);
    return '';
  };

  // Calculate weighted student average
  const calculateRowAverage = (row: GradeGridRow): number | null => {
    if (!gridData || gridData.subjects.length === 0) return null;
    let totalPoints = 0;
    let totalCoeffs = 0;

    for (const sub of gridData.subjects) {
      const key = `${row.studentId}-${sub.code}`;
      const dirty = dirtyMarks.get(key);

      let mark: number | null = null;
      let isAbsent = false;

      if (dirty) {
        mark = dirty.mark;
        isAbsent = dirty.isAbsent;
      } else {
        const val = row.marks[sub.code];
        if (val === 'ABS') isAbsent = true;
        else if (typeof val === 'number') mark = val;
      }

      if (!isAbsent && mark !== null && !Number.isNaN(mark)) {
        const coeff = sub.coefficient ?? 1;
        totalPoints += mark * coeff;
        totalCoeffs += coeff;
      }
    }

    if (totalCoeffs === 0) return null;
    return totalPoints / totalCoeffs;
  };

  // Calculate class average for a specific subject
  const calculateSubjectAverage = (subCode: string): number | null => {
    if (!gridData || gridData.rows.length === 0) return null;
    let total = 0;
    let count = 0;

    for (const row of gridData.rows) {
      const key = `${row.studentId}-${subCode}`;
      const dirty = dirtyMarks.get(key);

      let mark: number | null = null;
      let isAbsent = false;

      if (dirty) {
        mark = dirty.mark;
        isAbsent = dirty.isAbsent;
      } else {
        const val = row.marks[subCode];
        if (val === 'ABS') isAbsent = true;
        else if (typeof val === 'number') mark = val;
      }

      if (!isAbsent && mark !== null && !Number.isNaN(mark)) {
        total += mark;
        count += 1;
      }
    }

    if (count === 0) return null;
    return total / count;
  };

  // Recorded counts and overall average
  const { recordedCount, totalPossible, overallClassAverage } = useMemo(() => {
    if (!gridData || gridData.rows.length === 0) {
      return { recordedCount: 0, totalPossible: 0, overallClassAverage: null };
    }
    const total = gridData.rows.length * gridData.subjects.length;
    let recorded = 0;
    const studentAverages: number[] = [];

    for (const row of gridData.rows) {
      const avg = calculateRowAverage(row);
      if (avg !== null) studentAverages.push(avg);

      for (const sub of gridData.subjects) {
        const key = `${row.studentId}-${sub.code}`;
        const dirty = dirtyMarks.get(key);
        if (dirty) {
          if (dirty.isAbsent || dirty.mark !== null) recorded += 1;
        } else {
          const val = row.marks[sub.code];
          if (val === 'ABS' || (typeof val === 'number' && !Number.isNaN(val))) {
            recorded += 1;
          }
        }
      }
    }

    const overall =
      studentAverages.length > 0
        ? studentAverages.reduce((sum, a) => sum + a, 0) / studentAverages.length
        : null;

    return { recordedCount: recorded, totalPossible: total, overallClassAverage: overall };
  }, [gridData, dirtyMarks]);

  // Export current view to CSV
  const exportCsv = () => {
    if (!gridData || gridData.rows.length === 0) return;
    const currentClass = classesList.find((c) => c.id === selectedClassId);
    const className = currentClass ? formatClassCodeAr(currentClass.code) : 'القسم';

    const header = [
      'التلميذ',
      ...gridData.subjects.map((s) => `${s.code} (${s.nameAr})`),
      'المعدل',
    ];

    const lines = [
      header,
      ...gridData.rows.map((row) => {
        const avg = calculateRowAverage(row);
        return [
          row.fullName,
          ...gridData.subjects.map((s) => getCellValue(row.studentId, s.code) || '--'),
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
    <div className="space-y-4">
      {/* 1. Header with Breadcrumbs, Title, and Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav
            aria-label="مسار التنقل"
            className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1"
          >
            <span className="font-medium text-slate-500">تسجيل بيانات</span>
            <ChevronLeft aria-hidden="true" className="size-3 text-slate-400" />
            <Link
              href="/data/grades"
              className="font-medium text-slate-500 hover:text-slate-800 transition-colors"
            >
              النقاط
            </Link>
            <ChevronLeft aria-hidden="true" className="size-3 text-slate-400" />
            <span className="font-semibold text-slate-700">جدول النقاط العام</span>
          </nav>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 leading-tight">
            جدول النقاط العام
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            عرض ورصد نقاط المواد، تعديل العلامات، وحساب المعدلات الفردية ومعدل القسم آلياً.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/data/grades"
            className="h-9 px-3.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-2xs transition-colors"
          >
            <LayoutGrid className="size-4 text-slate-500" aria-hidden="true" />
            <span>لوحة اكتمال النقاط</span>
          </Link>

          <Link
            href="/data/grades/import"
            className="h-9 px-3.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-2xs transition-colors"
          >
            <FileSpreadsheet className="size-4 text-emerald-600" aria-hidden="true" />
            <span>استيراد كشف النقاط (إكسل)</span>
          </Link>

          <Button
            onClick={saveBatch}
            disabled={saving || dirtyMarks.size === 0}
            className={cn(
              'h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors',
              dirtyMarks.size > 0
                ? 'bg-primary hover:bg-primary-hover text-primary-foreground'
                : 'bg-slate-300 text-slate-500 cursor-not-allowed hover:bg-slate-300',
            )}
          >
            <Save className="size-4" aria-hidden="true" />
            <span>{saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}</span>
          </Button>
        </div>
      </div>

      {/* 2. Messages */}
      {msg && (
        <div
          role="alert"
          className={cn(
            'p-3.5 rounded-xl text-xs font-medium border flex items-center justify-between',
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200',
          )}
        >
          <span>{msg.text}</span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            className="font-bold text-sm px-1 opacity-70 hover:opacity-100 transition-opacity"
          >
            ×
          </button>
        </div>
      )}

      {/* 3. Toolbar Row: Class Selector, Term Segmented Control, Save Status, Progress */}
      <div className="rounded-xl border border-border bg-card p-3 shadow-soft flex flex-wrap items-center justify-between gap-3">
        {/* Right side in RTL: Class selector + Term segmented control */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">القسم:</span>
            <div className="relative">
              <select
                value={selectedClassId}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : '';
                  setSelectedClassId(val);
                  updateUrl({ classId: val ? String(val) : undefined });
                }}
                className="appearance-none h-9 ps-3 pe-8 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 hover:bg-slate-50 focus:bg-white focus:border-brand focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/15 focus-visible:ring-offset-0 focus-visible:outline-none transition-colors cursor-pointer"
              >
                {classesList.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {formatClassCodeAr(cls.code)} ({cls.code})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 size-4 text-slate-400"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">الفصل:</span>
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/60">
              {[
                { key: Term.T1, label: 'الفصل الأول' },
                { key: Term.T2, label: 'الفصل الثاني' },
                { key: Term.T3, label: 'الفصل الثالث' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setSelectedTerm(t.key);
                    updateUrl({ term: t.key });
                  }}
                  className={cn(
                    'px-3 py-1 text-xs font-semibold rounded-md transition-colors',
                    selectedTerm === t.key
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Left side in RTL: Export, Save Status Pill & Progress Badge */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            className="size-9 p-0 rounded-lg border-slate-200 text-slate-600 hover:bg-slate-50"
            title="تصدير كشف النقاط"
            aria-label="تصدير كشف النقاط"
          >
            <Download className="size-4" aria-hidden="true" />
          </Button>

          {dirtyMarks.size === 0 ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>جميع التغييرات محفوظة</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span>لديك {dirtyMarks.size} تعديل غير محفوظ</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            <CheckCircle2 className="size-3.5 text-slate-500" aria-hidden="true" />
            <span>
              تم رصد {recordedCount} / {totalPossible} علامة
            </span>
          </span>
        </div>
      </div>

      {/* 4. Table Card */}
      {loading ? (
        <div className="p-16 text-center text-slate-500 bg-white rounded-xl border border-border shadow-soft text-sm">
          جاري تحميل النقاط…
        </div>
      ) : !gridData || gridData.rows.length === 0 ? (
        <div className="p-16 text-center text-slate-500 bg-white rounded-xl border border-border shadow-soft text-sm">
          لا توجد نقاط مسجلة لهذا القسم في هذا الفصل. يمكنك استيراد النقاط عبر زر الاستيراد أعلاه.
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-xs">
              <thead className="border-b border-border bg-slate-50/80 text-muted-foreground">
                <tr>
                  {/* Right: Student column (sticky) */}
                  <th className="sticky right-0 z-20 bg-slate-50 px-4 py-3 text-start font-bold text-slate-700 border-l border-border whitespace-nowrap min-w-[200px]">
                    التلميذ
                  </th>

                  {/* Subjects columns */}
                  {gridData.subjects.map((sub) => (
                    <th
                      key={sub.code}
                      className="px-2.5 py-2.5 text-center whitespace-nowrap min-w-[76px] border-l border-border/50"
                    >
                      <div className="font-bold text-slate-800 text-xs tracking-tight">
                        {sub.code}
                      </div>
                      <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                        {sub.nameAr} · م: {sub.coefficient ?? 1}
                      </div>
                    </th>
                  ))}

                  {/* Left: Average column */}
                  <th className="px-4 py-3 text-center font-bold text-slate-700 whitespace-nowrap min-w-[90px]">
                    المعدل
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/60 bg-white">
                {gridData.rows.map((row, rIdx) => {
                  const rowAvg = calculateRowAverage(row);
                  return (
                    <tr key={row.studentId} className="hover:bg-slate-50/60 transition-colors">
                      {/* Student name & avatar */}
                      <td className="sticky right-0 z-10 bg-white hover:bg-slate-50/60 px-4 py-2 text-start font-bold text-slate-800 border-l border-border whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <OdooAvatar name={row.fullName} size="sm" />
                          <Link
                            href={`/data/students/${row.studentId}`}
                            className="hover:text-primary transition-colors text-xs font-bold text-slate-900"
                          >
                            {row.fullName}
                          </Link>
                        </div>
                      </td>

                      {/* Subject grade inputs */}
                      {gridData.subjects.map((sub, sIdx) => {
                        const val = getCellValue(row.studentId, sub.code);
                        const isDirty = dirtyMarks.has(`${row.studentId}-${sub.code}`);
                        const num = val === '' || val === 'غ' ? null : Number(val);
                        const isFailing = num !== null && !Number.isNaN(num) && num < 10;

                        return (
                          <td
                            key={sub.code}
                            className="p-1.5 text-center border-l border-border/40"
                          >
                            <input
                              ref={(el) => {
                                if (el) inputRefs.current.set(`${rIdx}-${sIdx}`, el);
                                else inputRefs.current.delete(`${rIdx}-${sIdx}`);
                              }}
                              type="text"
                              inputMode="decimal"
                              value={val}
                              placeholder="--"
                              onKeyDown={(e) => handleKeyDown(e, rIdx, sIdx)}
                              onChange={(e) =>
                                handleCellChange(row.studentId, sub.code, e.target.value)
                              }
                              className={cn(
                                'w-14 h-8 text-center text-xs font-semibold rounded-lg transition-colors focus:bg-white focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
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

                      {/* Average badge */}
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {rowAvg !== null ? (
                          <span
                            className={cn(
                              'inline-block min-w-[54px] px-2.5 py-1 text-center font-bold text-xs rounded-lg tabular-nums border',
                              rowAvg >= 10
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90'
                                : 'bg-rose-50 text-rose-700 border-rose-200/90',
                            )}
                          >
                            {rowAvg.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">--</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Footer Row: Class Averages */}
              <tfoot className="border-t border-border bg-slate-50/90 font-bold text-xs text-slate-800">
                <tr>
                  <td className="sticky right-0 z-10 bg-slate-50/90 px-4 py-3 text-start border-l border-border whitespace-nowrap">
                    معدل القسم
                  </td>

                  {gridData.subjects.map((sub) => {
                    const subAvg = calculateSubjectAverage(sub.code);
                    const isSubFailing = subAvg !== null && subAvg < 10;
                    return (
                      <td
                        key={sub.code}
                        className={cn(
                          'px-2.5 py-3 text-center tabular-nums whitespace-nowrap border-l border-border/40',
                          isSubFailing ? 'text-rose-600' : 'text-slate-800',
                        )}
                      >
                        {subAvg !== null ? subAvg.toFixed(2) : '--'}
                      </td>
                    );
                  })}

                  <td className="px-3 py-3 text-center tabular-nums whitespace-nowrap font-bold text-slate-900">
                    {overallClassAverage !== null ? overallClassAverage.toFixed(2) : '--'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* 5. Bottom Legend & Keyboard Shortcuts */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50/60 border-t border-border text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="inline-block size-3.5 rounded border border-rose-300 bg-rose-50" />
                <span>أقل من 10</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-block size-3.5 rounded border border-emerald-300 bg-emerald-50" />
                <span>معدل مقبول (≥ 10)</span>
              </div>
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
        </div>
      )}
    </div>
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
