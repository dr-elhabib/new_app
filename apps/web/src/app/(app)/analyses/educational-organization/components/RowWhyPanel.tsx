'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import type {
  OrganizationOverride,
  OrganizationRowResult,
  OrganizationStation,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';

export function RowWhyPanel({
  station,
  row,
  readOnly,
  onClose,
  onPutOverride,
}: {
  station: OrganizationStation;
  row: OrganizationRowResult;
  readOnly: boolean;
  onClose: () => void;
  onPutOverride: (input: OrganizationOverride) => Promise<void>;
}) {
  const [field, setField] = useState<'headcount' | 'groupsNeeded'>('headcount');
  const [value, setValue] = useState<string>(String(row.counts.headcount));
  const [reasonAr, setReasonAr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonAr.trim()) return;
    await onPutOverride({
      kind: 'CELL',
      station,
      rowKey: row.row.key,
      field,
      value: Math.max(0, Math.round(Number(value) || 0)),
      reasonAr: reasonAr.trim(),
    });
    onClose();
  };

  return (
    <aside
      aria-label="تفاصيل الحساب"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">{row.row.labelAr}</h3>
        <button type="button" aria-label="إغلاق" onClick={onClose} className="text-slate-400 hover:text-slate-700">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">{row.whyAr}</p>
      {row.shortfallWhyAr && (
        <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-800">
          {row.shortfallWhyAr}
        </p>
      )}

      {!readOnly && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2 border-t border-slate-100 pt-3">
          <div className="text-xs font-semibold text-slate-700">تعديل يدوي للخلية</div>
          <div className="flex flex-wrap gap-2">
            <select
              value={field}
              onChange={(e) => {
                const next = e.target.value as 'headcount' | 'groupsNeeded';
                setField(next);
                setValue(String(next === 'headcount' ? row.counts.headcount : row.groups.groupsNeeded));
              }}
              className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="headcount">تعداد السنة القادمة</option>
              <option value="groupsNeeded">الأفواج اللازمة</option>
            </select>
            <input
              type="number"
              min={0}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="h-8 w-24 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
            />
          </div>
          <input
            type="text"
            value={reasonAr}
            onChange={(e) => setReasonAr(e.target.value)}
            placeholder="سبب التعديل (إلزامي)"
            className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
          />
          <Button type="submit" disabled={!reasonAr.trim()} className="h-8 rounded-lg text-xs">
            حفظ التعديل
          </Button>
        </form>
      )}
    </aside>
  );
}
