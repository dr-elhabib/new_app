'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { type ClassCompleteness, type GradeTerm, Term } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

interface CompletenessResponse {
  locked: boolean;
  classes: Array<ClassCompleteness & { classCode: string }>;
}

export default function GradesCompletenessPage() {
  const [selectedTerm, setSelectedTerm] = useState<GradeTerm>(Term.T1);
  const [data, setData] = useState<CompletenessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showUnlockConfirm, setShowUnlockConfirm] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    setMsg(null);
    apiFetch<CompletenessResponse>(`/grades/completeness?term=${selectedTerm}`)
      .then((res) => setData(res))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل لوحة اكتمال النقاط.',
        });
      })
      .finally(() => setLoading(false));
  }, [selectedTerm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLock = async () => {
    setActionLoading(true);
    setMsg(null);
    try {
      await apiFetch('/grades/lock', {
        method: 'POST',
        body: JSON.stringify({ term: selectedTerm }),
      });
      setMsg({ type: 'ok', text: `تم اعتماد علامات ${selectedTerm} بنجاح وقفل التعديل.` });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل اعتماد الفصل.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnlock = async () => {
    setShowUnlockConfirm(false);
    setActionLoading(true);
    setMsg(null);
    try {
      await apiFetch('/grades/unlock', {
        method: 'POST',
        body: JSON.stringify({ term: selectedTerm }),
      });
      setMsg({
        type: 'ok',
        text: 'تم إلغاء اعتماد الفصل.',
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إلغاء اعتماد الفصل.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">لوحة اكتمال النقاط واعتماد الفصل</h1>
          <p className="text-sm text-muted-foreground mt-1">
            متابعة نسبة اكتمال صب النقاط حسب الأقسام والمواد، وقفل أو إلغاء اعتماد الفصل
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/grades/import"
            className="px-3 py-1.5 border rounded text-sm hover:bg-muted transition"
          >
            استيراد ملف النقاط
          </Link>
          <Link
            href="/grades/grid"
            className="px-3 py-1.5 border rounded text-sm hover:bg-muted transition"
          >
            كشف النقاط الشبكي
          </Link>
        </div>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-md text-sm border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Term Selector & Lock Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-card border rounded-lg p-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">الفصل الدراسي:</span>
          <div className="flex bg-muted p-1 rounded-lg">
            {[
              { id: Term.T1, label: 'الفصل الأول' },
              { id: Term.T2, label: 'الفصل الثاني' },
              { id: Term.T3, label: 'الفصل الثالث' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTerm(t.id as GradeTerm)}
                className={`px-4 py-1.5 text-sm rounded-md font-medium transition ${
                  selectedTerm === t.id
                    ? 'bg-background shadow text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {data && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">حالة الفصل:</span>
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${
                  data.locked
                    ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                {data.locked ? '🔒 معتمد ومقفل' : '🔓 مفتوح للتعديل'}
              </span>
            </div>

            {data.locked ? (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowUnlockConfirm(true)}
                className="px-4 py-1.5 text-sm font-medium rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition"
              >
                إلغاء الاعتماد
              </button>
            ) : (
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleLock}
                className="px-4 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition"
              >
                اعتماد الفصل
              </button>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Modal for Unlock */}
      {showUnlockConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card border rounded-lg shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-destructive">تأكيد إلغاء اعتماد الفصل</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              عند إلغاء الاعتماد، سيُتاح تعديل كشف النقاط واستيراد ملفات جديدة لهذا الفصل.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowUnlockConfirm(false)}
                className="px-4 py-2 border rounded-md text-sm hover:bg-muted transition"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleUnlock}
                className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md text-sm font-medium hover:bg-destructive/90 transition"
              >
                تأكيد إلغاء الاعتماد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Classes Grid */}
      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل بيانات اكتمال النقاط…
        </div>
      ) : !data || data.classes.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground text-sm border border-dashed rounded-lg bg-card">
          لا توجد أقسام مسجلة لهذا الموسم الدراسي.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.classes.map((cls) => (
            <div
              key={cls.classId}
              className="border rounded-lg p-5 bg-card space-y-4 shadow-sm hover:border-primary/50 transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold">{cls.classCode}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded font-medium ${
                    cls.percent === 100
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : cls.percent >= 50
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {cls.percent}%
                </span>
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full transition-[width] duration-300 motion-reduce:transition-none ${
                      cls.percent === 100
                        ? 'bg-emerald-500'
                        : cls.percent >= 50
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${cls.percent}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-muted-foreground pt-1">
                  <span>
                    المواد المكتملة: {cls.subjectsComplete} من {cls.subjectsTotal}
                  </span>
                  <span>
                    {cls.missingSubjects.length > 0
                      ? `${cls.missingSubjects.length} ناقصة`
                      : 'مكتمل'}
                  </span>
                </div>
              </div>

              {/* Missing subjects */}
              {cls.missingSubjects.length > 0 ? (
                <div className="pt-2 border-t text-xs space-y-1">
                  <span className="text-muted-foreground font-medium">مواد غير مكتملة:</span>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {cls.missingSubjects.map((sub) => (
                      <span
                        key={sub}
                        className="px-2 py-0.5 rounded bg-muted text-muted-foreground font-mono"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  ✓ تم رصد علامات كافة المواد لجميع التلاميذ
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
