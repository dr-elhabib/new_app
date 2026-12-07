'use client';

import { Info } from 'lucide-react';
import {
  type Finding,
  type HandledState,
  PROGRESSIVE_STATUS_AR,
  type ProgressiveStudentRow,
  type ProgressiveStudentStatus,
} from '@oriachad/shared';
import { formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

const STATUS_ORDER: ProgressiveStudentStatus[] = [
  'CANDIDATE',
  'NO_WISHES',
  'INCOMPLETE',
  'EXPECTED_REPEAT',
  'EXPECTED_LEAVE',
];

const STATUS_BAR_COLOR: Record<ProgressiveStudentStatus, string> = {
  CANDIDATE: 'bg-emerald-500',
  NO_WISHES: 'bg-amber-500',
  INCOMPLETE: 'bg-amber-400',
  EXPECTED_REPEAT: 'bg-rose-500',
  EXPECTED_LEAVE: 'bg-[#1E293B]',
};

const PROPOSAL_BAR_COLORS = [
  'bg-emerald-500',
  'bg-[#1E293B]',
  'bg-sky-500',
  'bg-teal-500',
  'bg-amber-500',
  'bg-violet-500',
];

interface ProgressiveDistributionCardProps {
  students: ProgressiveStudentRow[];
  findings: Finding[];
  handled: Record<string, HandledState>;
}

/** Visual breakdown of progressive orientation statuses, proposed options, and intervention coverage. */
export function ProgressiveDistributionCard({
  students,
  findings,
  handled,
}: ProgressiveDistributionCardProps) {
  if (students.length === 0) return null;

  const total = students.length;
  const statusCounts = new Map<ProgressiveStudentStatus, number>();
  const proposalCounts = new Map<string, number>();

  for (const s of students) {
    statusCounts.set(s.current.status, (statusCounts.get(s.current.status) ?? 0) + 1);
    const label = s.current.proposedOptionNameAr ?? 'بلا اقتراح';
    proposalCounts.set(label, (proposalCounts.get(label) ?? 0) + 1);
  }

  const topProposals = [...proposalCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'))
    .slice(0, 6);

  const studentFindings = findings.filter((f) => f.target.kind === 'STUDENT');
  const totalFindings = studentFindings.length;
  const handledOrScheduled = studentFindings.filter((f) => {
    const state = handled[`${f.target.id}:${f.diagnosis.id}`] ?? 'NOT_HANDLED';
    return state === 'HANDLED' || state === 'SCHEDULED';
  }).length;
  const handledPct =
    totalFindings > 0 ? Math.round((handledOrScheduled / totalFindings) * 1000) / 10 : 100;

  const withProposal = students.filter((s) => s.current.proposedOptionId !== null).length;
  const proposalPct = Math.round((withProposal / total) * 1000) / 10;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">توزيع التلاميذ حسب وضعية التوجيه</h3>
                <p className="text-xs text-slate-500">
                  بناءً على إجمالي التلاميذ المعنيين ({total} تلميذًا)
                </p>
              </div>
              <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 tabular-nums">
                نسبة المقترحين: {formatPercentAr(proposalPct)}
              </span>
            </div>

            <div className="space-y-3 pt-1">
              {STATUS_ORDER.map((status) => {
                const count = statusCounts.get(status) ?? 0;
                const pct = total > 0 ? (count / total) * 100 : 0;
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {PROGRESSIVE_STATUS_AR[status]}
                      </span>
                      <span className="font-medium text-slate-600 tabular-nums">
                        {count} تلميذ ({Math.round(pct)}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn(
                          'h-full rounded-full transition-[width] duration-300',
                          STATUS_BAR_COLOR[status],
                        )}
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Info className="size-4 text-slate-500" aria-hidden="true" />
                  <span>تغطية المعالجة والمتابعة</span>
                </div>
                <span className="text-xs font-bold text-emerald-700 tabular-nums">
                  {formatPercentAr(handledPct)}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, handledPct))}%` }}
                />
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                {totalFindings > 0
                  ? `تمت برمجة أو معالجة ${handledOrScheduled} من أصل ${totalFindings} مؤشر مسجل للتلاميذ.`
                  : 'لا توجد مؤشرات تتطلب تدخلاً في هذه المحطة.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800">
                توزيع المقترحات حسب الشعب (أبرز {topProposals.length})
              </div>
              <div className="space-y-2">
                {topProposals.map(([label, count], idx) => {
                  const pct = Math.round((count / total) * 100);
                  return (
                    <div key={label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-700">{label}</span>
                        <span className="text-slate-600 tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                        <div
                          className={cn(
                            'h-full rounded-full transition-[width] duration-300',
                            PROPOSAL_BAR_COLORS[idx % PROPOSAL_BAR_COLORS.length],
                          )}
                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
