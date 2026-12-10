import { formatLevelAr, type OrganizationResult } from '@oriachad/shared';

export function OverviewCard({ result }: { result: OrganizationResult }) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">توزيع التلاميذ والأفواج حسب المستوى</h2>
          <p className="text-xs text-slate-500">نسب النجاح والإعادة والتسرب مع التعداد المتوقع والأفواج</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {result.levels.map((lvl) => {
            const total = lvl.counts.registered || 1;
            const passPct = (lvl.counts.pass / total) * 100;
            const repPct = (lvl.counts.repeat / total) * 100;
            const leavePct = (lvl.counts.leave / total) * 100;
            return (
              <div key={lvl.levelCode} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{formatLevelAr(lvl.levelCode)}</span>
                  <span className="text-slate-500 tabular-nums">
                    ناجح {lvl.counts.pass} · معيد {lvl.counts.repeat} · متسرب {lvl.counts.leave}
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="bg-emerald-500" style={{ width: `${passPct}%` }} />
                  <div className="bg-amber-400" style={{ width: `${repPct}%` }} />
                  <div className="bg-rose-500" style={{ width: `${leavePct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 lg:col-span-5">
          <h3 className="text-xs font-bold text-slate-700">ملخص السنة القادمة</h3>
          <div className="divide-y divide-slate-200/70 text-xs">
            {result.levels.map((lvl) => (
              <div key={lvl.levelCode} className="flex items-center justify-between py-1.5">
                <span className="font-medium text-slate-800">{formatLevelAr(lvl.levelCode)}</span>
                <span className="tabular-nums text-slate-600">
                  {lvl.counts.headcount} تلميذ · {lvl.groups.groupsNeeded} لازمة / {lvl.groups.approvedGroups} معتمدة
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
