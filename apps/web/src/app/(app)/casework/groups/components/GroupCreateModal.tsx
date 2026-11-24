'use client';

import React, { useEffect, useState } from 'react';
import type {
  ClassRow,
  DiagnosisView,
  GroupCreateInput,
  GroupView,
  StudentRow,
} from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { classesService } from '@/services/classes.service';
import { diagnosesService } from '@/services/diagnoses.service';
import { groupsService } from '@/services/groups.service';
import { studentsService } from '@/services/students.service';

export type GroupCreateMode = 'CLASS' | 'LIST' | 'DIAGNOSIS';

export interface GroupCreateModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (createdGroup: GroupView) => void;
  onError?: (msg: string) => void;
}

export function GroupCreateModal({
  open,
  onClose,
  onSuccess,
  onError,
}: GroupCreateModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<GroupCreateMode>('CLASS');
  const [nameAr, setNameAr] = useState('');
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [studentsList, setStudentsList] = useState<StudentRow[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [classIds, setClassIds] = useState<number[]>([]);
  const [studentIds, setStudentIds] = useState<number[]>([]);
  const [diagnosisId, setDiagnosisId] = useState<number | ''>('');
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!open) return;
    setNameAr('');
    setMode('CLASS');
    setClassIds([]);
    setStudentIds([]);
    setDiagnosisId('');
    setQ('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Lookups load lazily, only for the mode in use; a failed lookup leaves the list empty.
    if (mode === 'CLASS') {
      classesService.list().then(setClasses).catch(() => undefined);
    } else if (mode === 'DIAGNOSIS') {
      diagnosesService.list().then(setDiagnoses).catch(() => undefined);
    } else if (mode === 'LIST') {
      studentsService
        .list({ status: 'ACTIVE', limit: 50, q })
        .then((r) => setStudentsList(r.items))
        .catch(() => undefined);
    }
  }, [open, mode, q]);

  if (!open) return null;

  const toggle = (list: number[], set: (v: number[]) => void, id: number) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: GroupCreateInput | null =
      mode === 'CLASS'
        ? { source: 'CLASS', nameAr, classIds }
        : mode === 'LIST'
          ? { source: 'LIST', nameAr, studentIds }
          : diagnosisId === ''
            ? null // the required <select> already blocks submitting without a diagnosis
            : { source: 'DIAGNOSIS', nameAr, diagnosisId };
    if (!body) return;

    setSubmitting(true);
    try {
      const g = await groupsService.create(body);
      onSuccess(g);
      onClose();
    } catch (err: unknown) {
      onError?.(err instanceof Error ? err.message : 'تعذّر إنشاء الفوج.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
        <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-foreground">إنشاء فوج إرشاد جديد</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors cursor-pointer"
            title="إغلاق"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                اسم الفوج
              </label>
              <input
                required
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="مثال: فوج المتأخرين دراسياً في مادة الرياضيات"
                className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                طريقة تحديد أعضاء الفوج
              </label>
              <div className="flex bg-muted/60 p-1 rounded-lg border border-border w-fit" role="tablist">
                {(['CLASS', 'LIST', 'DIAGNOSIS'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => setMode(m)}
                    className={`px-3 py-1.5 text-xs rounded-md font-medium transition-colors cursor-pointer ${
                      mode === m
                        ? 'bg-background shadow-xs text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {m === 'CLASS' ? 'من قسم' : m === 'LIST' ? 'اختيار التلاميذ' : 'من تشخيص'}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'CLASS' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground">اختر الأقسام</label>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-2 border border-border rounded-lg bg-background">
                  {classes.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 border border-border rounded-md text-xs bg-card hover:bg-muted/40 transition-colors cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={classIds.includes(c.id)}
                        onChange={() => toggle(classIds, setClassIds, c.id)}
                        className="rounded cursor-pointer"
                      />
                      {formatClassCodeAr(c.code)}
                    </label>
                  ))}
                  {classes.length === 0 && (
                    <p className="text-xs text-muted-foreground">لا توجد أقسام مسجلة.</p>
                  )}
                </div>
              </div>
            )}

            {mode === 'LIST' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-foreground">
                  بحث وتحديد التلاميذ
                </label>
                <input
                  placeholder="بحث باسم التلميذ…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <div className="max-h-56 overflow-y-auto border border-border rounded-lg divide-y divide-border bg-background">
                  {studentsList.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 p-2.5 text-xs hover:bg-muted/40 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={studentIds.includes(s.id)}
                        onChange={() => toggle(studentIds, setStudentIds, s.id)}
                        className="rounded cursor-pointer"
                      />
                      <span className="font-medium text-foreground">{s.fullName}</span>
                      {s.classCode && (
                        <span className="text-muted-foreground">· {formatClassCodeAr(s.classCode)}</span>
                      )}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">{studentIds.length} تلميذ محدد</p>
              </div>
            )}

            {mode === 'DIAGNOSIS' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground">
                  التشخيص (التلاميذ الذين آخر مقابلة منجزة لهم هذا العام بهذا التشخيص)
                </label>
                <select
                  required
                  value={diagnosisId}
                  onChange={(e) => setDiagnosisId(Number(e.target.value) || '')}
                  className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">— اختر التشخيص —</option>
                  {diagnoses.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.categoryAr} — {d.titleAr}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'جاري الإنشاء…' : 'إنشاء الفوج'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
