'use client';

import { useState } from 'react';
import type {
  OrganizationOverride,
  OrganizationResult,
  OrganizationStation,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';

export function NewGroupsTab({
  station,
  result,
  readOnly,
  onDecide,
  onAccept,
}: {
  station: OrganizationStation;
  result: OrganizationResult;
  readOnly: boolean;
  onDecide: (override: OrganizationOverride) => Promise<void> | void;
  onAccept: (rowKey: string) => Promise<void> | void;
}) {
  const shortfallRows = result.rows.filter((r) => r.groups.proposedNew > 0);
  const [editing, setEditing] = useState<{
    rowKey: string;
    decision: 'MODIFIED' | 'REJECTED';
    value: string;
    reasonAr: string;
  } | null>(null);

  if (shortfallRows.length === 0) {
    return (
      <p className="py-8 text-center text-sm font-medium text-emerald-700">
        الأفواج المعتمدة كافية
      </p>
    );
  }

  const submitDecision = async () => {
    if (!editing || !editing.reasonAr.trim()) return;
    await onDecide({
      kind: 'GROUP_REQUEST',
      station,
      rowKey: editing.rowKey,
      decision: editing.decision,
      value: editing.decision === 'MODIFIED' ? Math.max(0, Number(editing.value) || 0) : null,
      reasonAr: editing.reasonAr.trim(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-3">
      {shortfallRows.map((r) => (
        <div
          key={r.row.key}
          className="space-y-2 rounded-xl border border-slate-200/80 p-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-slate-900">{r.row.labelAr}</div>
              <div className="text-slate-600">{r.shortfallWhyAr ?? r.whyAr}</div>
              <div className="mt-1 font-semibold text-slate-800">
                المقترح: {r.groups.proposedNew} · المعتمد للطلب: {r.groups.keptNew}
                {r.groups.decisionReasonAr && ` (${r.groups.decisionReasonAr})`}
              </div>
            </div>

            {!readOnly && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void onAccept(r.row.key)}
                  className="h-7 rounded-lg px-2.5 text-xs"
                >
                  قبول
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setEditing({
                      rowKey: r.row.key,
                      decision: 'MODIFIED',
                      value: String(r.groups.keptNew),
                      reasonAr: r.groups.decisionReasonAr ?? '',
                    })
                  }
                  className="h-7 rounded-lg px-2.5 text-xs"
                >
                  تعديل
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setEditing({
                      rowKey: r.row.key,
                      decision: 'REJECTED',
                      value: '',
                      reasonAr: r.groups.decisionReasonAr ?? '',
                    })
                  }
                  className="h-7 rounded-lg px-2.5 text-xs text-rose-700"
                >
                  رفض
                </Button>
              </div>
            )}
          </div>

          {editing?.rowKey === r.row.key && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
              {editing.decision === 'MODIFIED' && (
                <input
                  type="number"
                  min={0}
                  aria-label="العدد المعدل"
                  value={editing.value}
                  onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                  className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs tabular-nums"
                />
              )}
              <input
                type="text"
                aria-label="سبب القرار"
                value={editing.reasonAr}
                onChange={(e) => setEditing({ ...editing, reasonAr: e.target.value })}
                placeholder="سبب القرار (إلزامي)"
                className="h-8 flex-1 rounded-lg border border-slate-200 px-2 text-xs"
              />
              <Button
                type="button"
                onClick={() => void submitDecision()}
                className="h-8 rounded-lg px-3 text-xs"
              >
                تأكيد القرار
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
