'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Download, Save, Upload } from 'lucide-react';
import {
  type ClassDesiresResponse,
  type ClassRow,
  formatClassCodeAr,
  validateDesireWishes,
} from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { downloadBlob } from '@/lib/print-pdf';
import { classesService } from '@/services/classes.service';
import { desiresService } from '@/services/desires.service';
import { DesiresGrid } from './DesiresGrid';
import { DesiresImportModal } from './DesiresImportModal';

const ORIENTATION_LEVELS = new Set(['4AM', '1AS']);

function buildDraftMap(data: ClassDesiresResponse): Record<number, number[]> {
  const map: Record<number, number[]> = {};
  for (const st of data.students) {
    const sorted = [...st.wishes].sort((a, b) => a.rank - b.rank);
    map[st.studentId] = sorted.map((w) => w.optionId);
  }
  return map;
}

function DesiresPageContent() {
  const router = useRouter();
  const pathname = usePathname() ?? '/orientation/desires';
  const searchParams = useSearchParams();
  const classIdParam = searchParams?.get('classId');

  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<number | ''>(
    classIdParam ? Number(classIdParam) : '',
  );

  const [data, setData] = useState<ClassDesiresResponse | null>(null);
  const [draftWishes, setDraftWishes] = useState<Record<number, number[]>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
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
        const eligible = list.filter((c) => ORIENTATION_LEVELS.has(c.level));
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
  }, [classIdParam, setClassInUrl]);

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
      return {
        studentId: st.studentId,
        wishes: selected.map((optionId, idx) => ({ rank: idx + 1, optionId })),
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
      const updated = await desiresService.saveClassDesires(selectedClassId, { items });
      setData(updated);
      setDraftWishes(buildDraftMap(updated));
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

  const completeness = data?.completeness;
  const completenessComplete = useMemo(
    () => completeness && completeness.total > 0 && completeness.filled === completeness.total,
    [completeness],
  );

  return (
    <ListPage>
      <ListPage.Header
        title="رغبات التلاميذ"
        subtitle="إدخال واستيراد رغبات التوجيه لأقسام السنة الرابعة متوسط والأولى ثانوي"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadTemplate}
              disabled={!data}
            >
              <Download className="me-1.5 h-4 w-4" />
              تصدير قالب Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(true)}
              disabled={!data}
            >
              <Upload className="me-1.5 h-4 w-4" />
              استيراد من Excel
            </Button>
            <Button type="button" onClick={handleSave} disabled={!data || saving}>
              <Save className="me-1.5 h-4 w-4" />
              {saving ? 'جارٍ الحفظ...' : 'حفظ الرغبات'}
            </Button>
          </div>
        }
      />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <label htmlFor="desires-class-select" className="text-sm font-medium text-slate-700">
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
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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

          {completeness && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMissing((v) => !v)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  completenessComplete
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                الاكتمال: {completeness.filled}/{completeness.total}
              </button>
            </div>
          )}
        </div>

        {showMissing && completeness && completeness.missingStudents.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="mb-1 font-semibold">التلاميذ بدون رغبات:</p>
            <p className="text-xs leading-relaxed">
              {completeness.missingStudents.map((s) => s.studentNameAr).join('، ')}
            </p>
          </div>
        )}

        {msg && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-sm ${
              msg.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        {data && data.unofferedOptions.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-2 text-sm font-semibold text-slate-800">
              تخصصات غير مفتوحة بالمؤسسة (للتلاميذ المحوّلين)
            </h3>
            <div className="flex flex-wrap gap-2">
              {data.unofferedOptions.map((opt) => (
                <label
                  key={opt.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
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
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            جارٍ تحميل الرغبات...
          </div>
        ) : data ? (
          <DesiresGrid
            students={data.students}
            allowedOptions={data.allowedOptions}
            draftWishes={draftWishes}
            onWishChange={handleWishChange}
          />
        ) : null}
      </div>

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
