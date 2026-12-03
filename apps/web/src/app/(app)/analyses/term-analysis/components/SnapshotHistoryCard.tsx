'use client';

import { useState } from 'react';
import { History } from 'lucide-react';
import type { TermSnapshotDiff, TermSnapshotSummary } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

const fmt = (v: number | null) => (v === null ? '—' : v.toFixed(2));
const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);
const fmtDelta = (v: number | null) => (v === null ? '—' : v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2));
const fmtIntDelta = (v: number) => (v > 0 ? `+${v}` : String(v));

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ar-DZ', { dateStyle: 'medium', timeStyle: 'short' });
}

/** Header trigger + modal showing saved-copy history and diff against the previous save. */
export function SnapshotHistoryModalButton({
  history,
  diff,
}: {
  history: TermSnapshotSummary[];
  diff: TermSnapshotDiff | null;
}) {
  const [open, setOpen] = useState(false);
  if (history.length === 0) return null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-9 gap-1.5 rounded-xl text-xs"
      >
        <History className="size-3.5" aria-hidden="true" />
        <span>النسخ المحفوظة</span>
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
          {history.length}
        </span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl rounded-2xl p-5">
          <div className="flex items-start gap-2.5 border-b border-slate-100 pb-3">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
              <History className="size-4" aria-hidden="true" />
            </span>
            <div>
              <DialogTitle className="text-sm font-bold text-slate-900">
                سجل النسخ المحفوظة ({history.length})
              </DialogTitle>
              <p className="text-xs text-slate-500">اللقطات التاريخية المحفوظة لتحليل نتائج الفصل</p>
            </div>
          </div>

          {diff && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs text-slate-700">
              <span className="font-medium text-slate-500">الفرق عن النسخة السابقة:</span>
              <span className="font-semibold">المعدل {fmtDelta(diff.averageDelta)}</span>
              <span className="font-semibold">
                النجاح {diff.passRateDelta === null ? '—' : `${fmtDelta(diff.passRateDelta)}%`}
              </span>
              <span className="font-semibold">التعداد {fmtIntDelta(diff.headcountDelta)}</span>
              <span>
                التشخيصات: +{diff.addedFindings} / -{diff.removedFindings}
              </span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pe-3 text-start font-semibold">تاريخ الحفظ</th>
                  <th className="py-2 pe-3 text-start font-semibold">التعداد</th>
                  <th className="py-2 pe-3 text-start font-semibold">المعدل</th>
                  <th className="py-2 pe-3 text-start font-semibold">نسبة النجاح</th>
                  <th className="py-2 text-start font-semibold">التشخيصات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pe-3 font-medium text-slate-800">{fmtDateTime(item.savedAt)}</td>
                    <td className="py-2 pe-3 tabular-nums">{item.headcount}</td>
                    <td className="py-2 pe-3 font-semibold tabular-nums">{fmt(item.average)}</td>
                    <td className="py-2 pe-3 font-semibold text-emerald-700 tabular-nums">{pct(item.passRate)}</td>
                    <td className="py-2 tabular-nums">{item.findingsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-8 rounded-xl px-4 text-xs">
              إغلاق
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
