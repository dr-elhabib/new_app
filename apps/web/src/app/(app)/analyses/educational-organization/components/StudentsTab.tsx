'use client';

import { useState } from 'react';
import {
  formatClassCodeAr,
  type OrganizationOverride,
  type OrganizationResult,
  type OrganizationStation,
  PROMOTION_STATUS_AR,
  type PromotionStatus,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';

export function StudentsTab({
  station,
  result,
  classFilter,
  readOnly,
  onClearClassFilter,
  onPutOverride,
}: {
  station: OrganizationStation;
  result: OrganizationResult;
  classFilter: number | null;
  readOnly: boolean;
  onClearClassFilter: () => void;
  onPutOverride: (input: OrganizationOverride) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PromotionStatus>('ALL');
  const [editing, setEditing] = useState<{
    studentId: number;
    status: 'PASS' | 'REPEAT' | 'LEAVE';
    reasonAr: string;
  } | null>(null);

  const filtered = result.students.filter((s) => {
    if (classFilter !== null && s.classId !== classFilter) return false;
    if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim();
      if (!s.nameAr.includes(q) && !formatClassCodeAr(s.classCode).includes(q)) return false;
    }
    return true;
  });

  const submitOverride = async () => {
    if (!editing || !editing.reasonAr.trim()) return;
    await onPutOverride({
      kind: 'STUDENT_STATUS',
      station,
      studentId: editing.studentId,
      status: editing.status,
      reasonAr: editing.reasonAr.trim(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث عن تلميذ أو قسم"
          className="h-8 w-56 rounded-lg border border-slate-200 px-3 text-xs"
        />
        <select
          aria-label="تصفية حسب الوضعية"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PromotionStatus)}
          className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
        >
          <option value="ALL">كل الوضعيات</option>
          <option value="PASS">{PROMOTION_STATUS_AR.PASS}</option>
          <option value="REPEAT">{PROMOTION_STATUS_AR.REPEAT}</option>
          <option value="LEAVE">{PROMOTION_STATUS_AR.LEAVE}</option>
          <option value="UNKNOWN">{PROMOTION_STATUS_AR.UNKNOWN}</option>
        </select>
        {classFilter !== null && (
          <button
            type="button"
            onClick={onClearClassFilter}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            إلغاء تصفية القسم
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
              <th className="px-2 py-2 text-start font-semibold">التلميذ</th>
              <th className="px-2 py-2 text-start font-semibold">القسم</th>
              <th className="px-2 py-2 text-start font-semibold">المعدل</th>
              <th className="px-2 py-2 text-start font-semibold">السن</th>
              <th className="px-2 py-2 text-start font-semibold">الإعادات</th>
              <th className="px-2 py-2 text-start font-semibold">الوضعية</th>
              <th className="px-2 py-2 text-start font-semibold">السبب</th>
              {!readOnly && <th className="px-2 py-2 text-start font-semibold" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <tr key={s.studentId}>
                <td className="px-2 py-2 font-medium text-slate-800">{s.nameAr}</td>
                <td className="px-2 py-2">{formatClassCodeAr(s.classCode)}</td>
                <td className="px-2 py-2 tabular-nums">
                  {s.average !== null ? s.average.toFixed(2) : '—'}
                </td>
                <td className="px-2 py-2 tabular-nums">{s.age}</td>
                <td className="px-2 py-2 tabular-nums">{s.repeatCount}</td>
                <td className="px-2 py-2">
                  {PROMOTION_STATUS_AR[s.status]}
                  {s.statusOverridden && (
                    <span className="ms-1 rounded bg-sky-100 px-1 text-[10px] text-sky-800">
                      يدوي
                    </span>
                  )}
                </td>
                <td className="px-2 py-2 text-slate-600">{s.whyAr}</td>
                {!readOnly && (
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          studentId: s.studentId,
                          status: s.status === 'UNKNOWN' ? 'PASS' : s.status,
                          reasonAr: '',
                        })
                      }
                      className="text-sky-700 hover:underline"
                    >
                      تعديل
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <select
            value={editing.status}
            onChange={(e) =>
              setEditing({ ...editing, status: e.target.value as 'PASS' | 'REPEAT' | 'LEAVE' })
            }
            className="h-8 rounded-lg border border-slate-200 px-2"
          >
            <option value="PASS">{PROMOTION_STATUS_AR.PASS}</option>
            <option value="REPEAT">{PROMOTION_STATUS_AR.REPEAT}</option>
            <option value="LEAVE">{PROMOTION_STATUS_AR.LEAVE}</option>
          </select>
          <input
            type="text"
            value={editing.reasonAr}
            onChange={(e) => setEditing({ ...editing, reasonAr: e.target.value })}
            placeholder="سبب التعديل"
            className="h-8 flex-1 rounded-lg border border-slate-200 px-2"
          />
          <Button type="button" onClick={() => void submitOverride()} className="h-8 text-xs">
            حفظ
          </Button>
        </div>
      )}
    </div>
  );
}
