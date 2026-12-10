'use client';

import { useState, type ReactNode } from 'react';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

export function SnapshotHistoryModalButton<S extends { id: number }>({
  history,
  subtitle = 'اللقطات التاريخية المحفوظة',
  headers,
  renderRow,
  diffNode,
}: {
  history: S[];
  subtitle?: string;
  headers: ReadonlyArray<string>;
  renderRow: (item: S) => ReactNode;
  diffNode?: ReactNode;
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
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>

          {diffNode}

          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  {headers.map((h, i) => (
                    <th
                      key={h}
                      className={`py-2 text-start font-semibold ${i < headers.length - 1 ? 'pe-3' : ''}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>{renderRow(item)}</tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="h-8 rounded-xl px-4 text-xs"
            >
              إغلاق
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
