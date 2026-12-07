'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ClipboardCheck, Download, LayoutGrid, PieChart, Save, Search, Upload } from 'lucide-react';
import {
  type ClassDesiresResponse,
  type ClassRow,
  type DesireChangeView,
  formatClassCodeAr,
  SchoolType,
  validateDesireWishes,
} from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { downloadBlob } from '@/lib/print-pdf';
import { useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { desiresService } from '@/services/desires.service';
import { DesiresGrid } from '../DesiresGrid';
import { DesiresImportModal } from '../DesiresImportModal';

const ORIENTATION_LEVELS = new Set(['4AM', '1AS']);
type StatusFilter = 'ALL' | 'MISSING' | 'FILLED';

function buildDraftMap(data: ClassDesiresResponse): Record<number, number[]> {
  const map: Record<number, number[]> = {};
  for (const st of data.students) {
    const sorted = [...st.wishes].sort((a, b) => a.rank - b.rank);
    map[st.studentId] = sorted.map((w) => w.optionId);
  }
  return map;
}

function DesiresPageContent() {
  const { session } = useSession();
  const schoolType = session?.user?.schoolType ?? null;
  const router = useRouter();
  const pathname = usePathname() ?? '/orientation/desires/entry';
  const searchParams = useSearchParams();
  const classIdParam = searchParams?.get('classId');

  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<number | ''>(
    classIdParam ? Number(classIdParam) : '',
  );

  const [data, setData] = useState<ClassDesiresResponse | null>(null);
  const [draftWishes, setDraftWishes] = useState<Record<number, number[]>>({});
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [openHistoryId, setOpenHistoryId] = useState<number | null>(null);
  const [historyByStudent, setHistoryByStudent] = useState<Record<number, DesireChangeView[]>>({});
  const [loadingHistoryId, setLoadingHistoryId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const setClassInUrl = useCallback(
    (classId: number | '') => {
      const sp = new URLSearchParams(searchParams?.toString() ?? '');
      if (classId) sp.set('classId', String(classId));
      else sp.delete('classId');
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    let active = true;
    setClassesLoading(true);
    classesService
      .list()
      .then((list) => {
        if (!active) return;
        const targetLevel =
          schoolType === SchoolType.MIDDLE
            ? '4AM'
            : schoolType === SchoolType.SECONDARY
              ? '1AS'
              : null;
        const eligible = list.filter((c) =>
          targetLevel ? c.level === targetLevel : ORIENTATION_LEVELS.has(c.level),
        );
        setClassesList(eligible);
        if (eligible.length > 0 && !classIdParam) {
          const firstId = eligible[0]!.id;
          setSelectedClassId(firstId);
          setClassInUrl(firstId);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setMsg({
            type: 'err',
            text: err instanceof Error ? err.message : 'تعذر تحميل قائمة الأقسام.',
          });
        }
      })
      .finally(() => {
        if (active) setClassesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [classIdParam, schoolType, setClassInUrl]);

  const loadClassDesires = useCallback(async (classId: number) => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await desiresService.getClassDesires(classId);
      setData(res);
      setDraftWishes(buildDraftMap(res));
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل رغبات القسم.',
      });
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof selectedClassId === 'number' && selectedClassId > 0) {
      void loadClassDesires(selectedClassId);
    }
  }, [selectedClassId, loadClassDesires]);

  const handleWishChange = (studentId: number, rankIndex: number, optionId: number | null) => {
    setDraftWishes((prev) => {
      const current = [...(prev[studentId] ?? [])];
      if (optionId === null) {
        current.splice(rankIndex, current.length - rankIndex);
      } else {
        current[rankIndex] = optionId;
      }
      return { ...prev, [studentId]: current };
    });
  };

  const handleSave = async () => {
    if (!data || typeof selectedClassId !== 'number') return;
    const allowedIds = new Set(data.allowedOptions.map((o) => o.id));
    const items = data.students.map((st) => {
      const selected = (draftWishes[st.studentId] ?? []).filter((id) => id > 0);
      const rawReason = reasons[st.studentId]?.trim() ?? '';
      return {
        studentId: st.studentId,
        wishes: selected.map((optionId, idx) => ({ rank: idx + 1, optionId })),
        ...(rawReason.length > 0 ? { reasonAr: rawReason } : {}),
      };
    });

    for (const item of items) {
      const errCode = validateDesireWishes(item.wishes, allowedIds);
      if (errCode) {
        setMsg({ type: 'err', text: 'تحقق من تسلسل الرغبات وعدم تكرارها.' });
        return;
      }
    }

    setSaving(true);
    setMsg(null);
    try {
      const updated = await desiresService.saveClassDesires(selectedClassId, {
        source: 'ENTRY',
        items,
      });
      setData(updated);
      setDraftWishes(buildDraftMap(updated));
      setReasons({});
      setHistoryByStudent({});
      setMsg({ type: 'ok', text: 'تم حفظ رغبات القسم بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ رغبات القسم.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUnoffered = async (optionId: number, enabled: boolean) => {
    if (typeof selectedClassId !== 'number') return;
    setTogglingId(optionId);
    setMsg(null);
    try {
      await desiresService.toggleUnofferedOption({ optionId, enabled });
      await loadClassDesires(selectedClassId);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'تعذر تحديث حالة التخصص غير المفتوح.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDownloadTemplate = async () => {
    if (typeof selectedClassId !== 'number' || !data) return;
    try {
      const blob = await desiresService.downloadTemplate(selectedClassId);
      downloadBlob(blob, `desires-${data.classCode}.xlsx`);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل قالب Excel.',
      });
    }
  };

  const handleToggleHistory = useCallback(
    async (studentId: number) => {
      if (openHistoryId === studentId) {
        setOpenHistoryId(null);
        return;
      }
      setOpenHistoryId(studentId);
      if (historyByStudent[studentId]) return;
      setLoadingHistoryId(studentId);
      try {
        const list = await desiresService.getDesireHistory(studentId);
        setHistoryByStudent((prev) => ({ ...prev, [studentId]: list }));
      } catch (err: unknown) {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'تعذر تحميل سجل التغييرات.',
        });
      } finally {
        setLoadingHistoryId(null);
      }
    },
    [historyByStudent, openHistoryId],
  );

  const savedWishes = useMemo(() => (data ? buildDraftMap(data) : {}), [data]);

  const isDirty = useMemo(() => {
    if (!data) return false;
    return data.students.some((st) => {
      const a = (draftWishes[st.studentId] ?? []).filter((id) => id > 0);
      const b = (savedWishes[st.studentId] ?? []).filter((id) => id > 0);
      if (a.length !== b.length) return true;
      return a.some((val, i) => val !== b[i]);
    });
  }, [data, draftWishes, savedWishes]);

  const liveStats = useMemo(() => {
    if (!data) return { filled: 0, total: 0, pct: 0, firstChoiceCounts: new Map<number, number>() };
    const total = data.students.length;
    let filled = 0;
    const firstChoiceCounts = new Map<number, number>();
    for (const st of data.students) {
      const firstId = draftWishes[st.studentId]?.[0];
      if (firstId && firstId > 0) {
        filled += 1;
        firstChoiceCounts.set(firstId, (firstChoiceCounts.get(firstId) ?? 0) + 1);
      }
    }
    const pct = total > 0 ? Math.round((filled / total) * 100) : 0;
    return { filled, total, pct, firstChoiceCounts };
  }, [data, draftWishes]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.students.filter((st) => {
      const isFilled = Boolean(draftWishes[st.studentId]?.[0]);
      if (statusFilter === 'FILLED' && !isFilled) return false;
      if (statusFilter === 'MISSING' && isFilled) return false;
      if (!q) return true;
      return st.studentNameAr.toLowerCase().includes(q);
    });
  }, [data, draftWishes, searchQuery, statusFilter]);

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[
          { label: 'تسجيل بيانات' },
          { label: 'رغبات التلاميذ', href: '/orientation/desires' },
          { label: 'إدخال الرغبات' },
        ]}
        title="رغبات التلاميذ"
        subtitle={
          schoolType === SchoolType.MIDDLE
            ? 'إدخال واستيراد رغبات التوجيه لأقسام السنة الرابعة متوسط مع تتبع نسب الإقبال'
            : schoolType === SchoolType.SECONDARY
              ? 'إدخال واستيراد رغبات التوجيه لأقسام السنة الأولى ثانوي مع تتبع نسب الإقبال'
              : 'إدخال واستيراد رغبات التوجيه لأقسام السنة الرابعة متوسط والأولى ثانوي مع تتبع نسب الإقبال'
        }
        actions={
          <>
            <Link
              href="/orientation/desires"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              <span>لوحة الاكتمال</span>
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadTemplate}
              disabled={!data}
              className="h-9 gap-1.5 rounded-xl text-xs"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>تصدير قالب Excel</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(true)}
              disabled={!data}
              className="h-9 gap-1.5 rounded-xl text-xs"
            >
              <Upload className="size-3.5" aria-hidden="true" />
              <span>استيراد من Excel</span>
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={!data || saving || !isDirty}
              className="h-9 gap-1.5 rounded-xl bg-[#1E293B] text-xs text-white hover:bg-[#0F172A]"
            >
              <Save className="size-3.5" aria-hidden="true" />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ الرغبات'}</span>
            </Button>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      {data && (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <ListPage.Card className="p-4 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <ClipboardCheck className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-xs font-bold text-slate-900">تقدم إدخال الرغبات للقسم</h2>
                  <p className="text-[11px] text-slate-500">
                    تم إدخال {liveStats.filled} من أصل {liveStats.total} تلميذاً
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums',
                  liveStats.total > 0 && liveStats.filled === liveStats.total
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800',
                )}
              >
                {liveStats.filled} / {liveStats.total} ({liveStats.pct}%)
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn(
                  'h-full rounded-full transition-[width]',
                  liveStats.total > 0 && liveStats.filled === liveStats.total
                    ? 'bg-emerald-600'
                    : 'bg-[#1E293B]',
                )}
                style={{ width: `${liveStats.pct}%` }}
              />
            </div>
          </ListPage.Card>

          <ListPage.Card className="p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PieChart className="size-4 text-slate-500" aria-hidden="true" />
                <h2 className="text-xs font-bold text-slate-900">
                  توزيع الرغبة الأولى (الرغبة 1) في القسم
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">يتحدث تلقائياً أثناء الإدخال</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {data.allowedOptions.map((opt) => {
                const count = liveStats.firstChoiceCounts.get(opt.id) ?? 0;
                return (
                  <span
                    key={opt.id}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-medium',
                      count > 0
                        ? 'border-slate-300 bg-slate-50 text-slate-900'
                        : 'border-slate-200/80 bg-white text-slate-500',
                    )}
                  >
                    <span>{opt.nameAr}</span>
                    <span
                      className={cn(
                        'inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                        count > 0 ? 'bg-[#1E293B] text-white' : 'bg-slate-100 text-slate-500',
                      )}
                    >
                      {count}
                    </span>
                  </span>
                );
              })}
            </div>
          </ListPage.Card>
        </div>
      )}

      {data && data.unofferedOptions.length > 0 && (
        <ListPage.Card className="p-4">
          <h3 className="mb-2 text-xs font-bold text-slate-800">
            تخصصات غير مفتوحة بالمؤسسة (للتلاميذ المحوّلين)
          </h3>
          <div className="flex flex-wrap gap-2">
            {data.unofferedOptions.map((opt) => (
              <label
                key={opt.id}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={opt.enabled}
                  disabled={togglingId === opt.id || (opt.enabled && opt.inUse)}
                  onChange={(e) => handleToggleUnoffered(opt.id, e.target.checked)}
                />
                <span>{opt.nameAr}</span>
                {opt.enabled && opt.inUse && (
                  <span className="text-[11px] text-amber-700">(مرتبطة برغبات)</span>
                )}
              </label>
            ))}
          </div>
        </ListPage.Card>
      )}

      <ListPage.Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="desires-class-select" className="text-xs font-semibold text-slate-600">
                القسم:
              </label>
              <select
                id="desires-class-select"
                value={selectedClassId}
                disabled={classesLoading}
                onChange={(e) => {
                  const nextId = e.target.value ? Number(e.target.value) : '';
                  setSelectedClassId(nextId);
                  setClassInUrl(nextId);
                }}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
              >
                {classesList.length === 0 ? (
                  <option value="">لا توجد أقسام 4AM أو 1AS</option>
                ) : (
                  classesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatClassCodeAr(c.code)}
                    </option>
                  ))
                )}
              </select>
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
                placeholder="ابحث عن تلميذ بالاسم..."
                aria-label="ابحث عن تلميذ بالاسم"
                className="h-9 w-56 sm:w-64 rounded-xl border border-slate-200 bg-white pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="تصفية حسب الاكتمال" className="inline-flex rounded-xl bg-slate-100 p-1">
              {(
                [
                  ['ALL', 'الكل'],
                  ['MISSING', 'ناقصة'],
                  ['FILLED', 'مكتملة'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                    statusFilter === key
                      ? 'bg-[#1E293B] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {data && (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold',
                  isDirty
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-1.5 rounded-full',
                    isDirty ? 'bg-amber-500' : 'bg-emerald-500',
                  )}
                />
                <span>{isDirty ? 'تغييرات غير محفوظة' : 'جميع الرغبات محفوظة'}</span>
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <div aria-busy="true" className="space-y-2.5 p-4">
            <span className="sr-only">جارٍ تحميل الرغبات...</span>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} aria-hidden="true" className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : data ? (
          <DesiresGrid
            students={filteredStudents}
            totalStudents={data.students.length}
            allowedOptions={data.allowedOptions}
            draftWishes={draftWishes}
            onWishChange={handleWishChange}
            savedWishes={savedWishes}
            reasons={reasons}
            onReasonChange={(studentId, reason) =>
              setReasons((prev) => ({ ...prev, [studentId]: reason }))
            }
            historyByStudent={historyByStudent}
            loadingHistoryId={loadingHistoryId}
            openHistoryId={openHistoryId}
            onToggleHistory={(studentId) => void handleToggleHistory(studentId)}
          />
        ) : null}
      </ListPage.Card>

      {data && typeof selectedClassId === 'number' && (
        <DesiresImportModal
          open={importOpen}
          classId={selectedClassId}
          classCode={data.classCode}
          onClose={() => setImportOpen(false)}
          onSuccess={() => void loadClassDesires(selectedClassId)}
        />
      )}
    </ListPage>
  );
}

export default function DesiresPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-500">جارٍ التحميل...</div>
      }
    >
      <DesiresPageContent />
    </Suspense>
  );
}
