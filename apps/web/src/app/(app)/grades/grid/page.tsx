'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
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
import { apiFetch } from '@/lib/api';
import { ControlPanel } from '@/components/odoo/ControlPanel';

export default function GradeGridPage() {
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | ''>('');
  const [selectedTerm, setSelectedTerm] = useState<GradeTerm>(Term.T1);

  const [gridData, setGridData] = useState<GradeGrid | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Local edits tracking: key: `${studentId}-${subjectCode}` -> { mark: number | null, isAbsent: boolean }
  const [dirtyMarks, setDirtyMarks] = useState<
    Map<string, { studentId: number; subjectCode: string; mark: number | null; isAbsent: boolean }>
  >(new Map());

  // Load classes
  useEffect(() => {
    apiFetch<ClassRow[]>('/classes')
      .then((data) => {
        setClassesList(data);
        if (data.length > 0 && selectedClassId === '') {
          setSelectedClassId(data[0]!.id);
        }
      })
      .catch(() => {});
  }, [selectedClassId]);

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
    } else if (clean === '') {
      mark = null;
    } else {
      const num = Number(clean.replace(',', '.'));
      if (!Number.isNaN(num) && num >= 0 && num <= 20) {
        mark = num;
      } else {
        // Invalid, ignore or keep as is
        return;
      }
    }

    const next = new Map(dirtyMarks);
    next.set(key, { studentId, subjectCode, mark, isAbsent });
    setDirtyMarks(next);
  };

  const saveBatch = async () => {
    if (dirtyMarks.size === 0) return;
    setSaving(true);
    setMsg(null);

    const changes: BatchGradeChange[] = Array.from(dirtyMarks.values());
    try {
      await apiFetch<{ updated: number }>('/grades/batch', {
        method: 'PUT',
        body: JSON.stringify({
          term: selectedTerm,
          changes,
        }),
      });
      setMsg({ type: 'ok', text: `تم حفظ ${changes.length} نقطة بنجاح.` });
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

  const getCellDisplay = (row: GradeGridRow, subCode: string): string => {
    const key = `${row.studentId}-${subCode}`;
    const dirty = dirtyMarks.get(key);
    if (dirty) {
      if (dirty.isAbsent) return 'غ';
      return dirty.mark !== null ? String(dirty.mark) : '';
    }

    const val = row.marks[subCode];
    if (val === 'ABS') return 'غ';
    if (val !== null && val !== undefined) return String(val);
    return '';
  };

  return (
    <div className="space-y-4">
      <h1 className="sr-only">جدول النقاط العام</h1>
      <ControlPanel
        breadcrumbs={[
          { label: 'النقاط', href: '/grades' },
          { label: 'جدول النقاط العام' },
        ]}
        primaryAction={
          dirtyMarks.size > 0
            ? {
                label: saving ? 'جاري الحفظ…' : `حفظ التعديلات (${dirtyMarks.size})`,
                onClick: saveBatch,
                disabled: saving,
              }
            : undefined
        }
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href="/grades/import"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              استيراد كشف النقاط (إكسل)
            </Link>
            <Link
              href="/grades"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              لوحة اكتمال النقاط
            </Link>
          </div>
        }
      />

      {/* Messages */}
      {msg && (
        <div
          className={`p-4 rounded-xl text-sm ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Filter and Save Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">القسم</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value ? Number(e.target.value) : '')}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {classesList.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {formatClassCodeAr(cls.code)} ({formatLevelAr(cls.level)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">الفصل</label>
            <select
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value as GradeTerm)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="T1">الفصل الأول</option>
              <option value="T2">الفصل الثاني</option>
              <option value="T3">الفصل الثالث</option>
            </select>
          </div>
        </div>

        {dirtyMarks.size > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200 font-medium">
              لديك {dirtyMarks.size} تعديل غير محفوظ
            </span>
            <button
              onClick={saveBatch}
              disabled={saving}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50 transition"
            >
              {saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}
            </button>
          </div>
        )}
      </div>

      {/* Grid Table */}
      {loading ? (
        <div className="p-12 text-center text-gray-500 bg-white rounded-2xl border border-gray-200">
          جاري تحميل النقاط…
        </div>
      ) : !gridData || gridData.rows.length === 0 ? (
        <div className="p-12 text-center text-gray-500 bg-white rounded-2xl border border-gray-200">
          لا توجد نقاط مسجلة لهذا القسم في هذا الفصل. يمكنك استيراد النقاط من الرقمنة عبر الزر
          أعلاه.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs">
              <thead className="bg-gray-50 text-gray-700 font-semibold sticky top-0">
                <tr>
                  <th className="px-4 py-3 text-right whitespace-nowrap border-l border-gray-200 bg-gray-50 sticky right-0 z-10">
                    التلميذ
                  </th>
                  {gridData.subjects.map((sub) => (
                    <th
                      key={sub.code}
                      className="px-3 py-3 text-center whitespace-nowrap min-w-[70px]"
                      title={sub.nameAr}
                    >
                      {sub.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {gridData.rows.map((row) => (
                  <tr key={row.studentId} className="hover:bg-gray-50/70 transition">
                    <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap border-l border-gray-100 bg-white sticky right-0 z-10">
                      {row.fullName}
                    </td>
                    {gridData.subjects.map((sub) => {
                      const display = getCellDisplay(row, sub.code);
                      const isDirty = dirtyMarks.has(`${row.studentId}-${sub.code}`);
                      return (
                        <td key={sub.code} className="p-1 text-center">
                          <input
                            type="text"
                            value={display}
                            onChange={(e) =>
                              handleCellChange(row.studentId, sub.code, e.target.value)
                            }
                            className={`w-14 text-center py-1 px-1.5 rounded border text-xs transition ${
                              isDirty
                                ? 'bg-amber-50 border-amber-400 font-bold text-amber-900 ring-1 ring-amber-300'
                                : display === 'غ'
                                  ? 'bg-rose-50 text-rose-700 font-bold border-rose-200'
                                  : 'border-gray-200 text-gray-800 hover:border-gray-300 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500'
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
