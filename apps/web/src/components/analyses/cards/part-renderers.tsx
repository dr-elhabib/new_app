import React, { useState } from 'react';
import {
  type AggregatedGradesData,
  type BandKey,
  type CardPart,
  type CaseworkSummaryPartData,
  GRADE_BANDS,
  type PastSchoolingPartData,
  type StudentGradesData,
  type SubjectGradesData,
  TERM_KEY_AR,
  type TermResultRow,
  type TermResultsPartData,
} from '@oriachad/shared';
import { DataTable } from '@/components/ui/data-table';
import { deltaToneClass, formatAverageAr, formatDeltaAr, formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { CardDiagnosesBlock } from './CardDiagnosesBlock';
import { CardPartsWorkspace, type RenderedCardPart } from './CardPartsWorkspace';
import { GradeBandTable } from './GradeBandTable';
import { renderOrientationPart } from './orientation-part-renderer';
import { renderOrganizationPart } from './organization-part-renderer';
import { renderProgressivePart } from './progressive-part-renderer';
import { StatTile } from './StatTile';

function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
}

/** Renders the GRADES card part for student, subject, or aggregated scopes. */
export function renderGradesPart(data: unknown, pastSchoolingData?: PastSchoolingPartData): React.ReactNode {
  if (!data || typeof data !== 'object') return null;

  const diagnosesNode = <CardDiagnosesBlock diagnoses={pastSchoolingData?.findings ?? []} />;

  // Student scope
  if ('generalAverage' in data && 'subjects' in data && !('totalStudents' in data)) {
    const sData = data as StudentGradesData;
    return (
      <div className="space-y-4">
        <StatTile
          label="المعدل العام"
          value={formatNumber(sData.generalAverage)}
          accent
          className="inline-block min-w-[160px]"
        />

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-start text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/60 text-muted-foreground">
                <th className="py-2.5 px-3 text-start font-semibold">المادة</th>
                <th className="py-2.5 px-3 text-center font-semibold">الفصل 1</th>
                <th className="py-2.5 px-3 text-center font-semibold">الفصل 2</th>
                <th className="py-2.5 px-3 text-center font-semibold">الفصل 3</th>
                <th className="py-2.5 px-3 text-center font-semibold">المعدل السنوي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {sData.subjects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground">
                    لا توجد علامات مسجلة لهذا التلميذ
                  </td>
                </tr>
              ) : (
                sData.subjects.map((s) => {
                  const below = s.average !== null && s.average !== undefined && s.average < 10;
                  return (
                    <tr key={s.subjectCode} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2 px-3 font-medium text-foreground">{s.nameAr || s.subjectCode}</td>
                      <td className="py-2 px-3 text-center tabular-nums">{formatNumber(s.marks?.T1)}</td>
                      <td className="py-2 px-3 text-center tabular-nums">{formatNumber(s.marks?.T2)}</td>
                      <td className="py-2 px-3 text-center tabular-nums">{formatNumber(s.marks?.T3)}</td>
                      <td
                        className={cn(
                          'py-2 px-3 text-center font-semibold tabular-nums',
                          below && 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
                        )}
                      >
                        {formatNumber(s.average)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {diagnosesNode}
      </div>
    );
  }

  // Aggregated scope (Class, Level, Stream, Establishment) or Subject scope
  if ('subjects' in data || 'classes' in data) {
    return (
      <div className="space-y-4">
        <GradeBandTable data={data as AggregatedGradesData | SubjectGradesData} />
        {diagnosesNode}
      </div>
    );
  }

  return null;
}

/** Renders the PAST_SCHOOLING card part (findings and why). */
export function renderPastSchoolingPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const pData = data as PastSchoolingPartData;
  const findings = pData.findings ?? [];

  if (findings.length === 0) {
    return (
      <div className="py-6 text-center text-xs sm:text-sm text-muted-foreground">
        لا توجد ملاحظات أو تشخيصات مسجلة للمسار السابق
      </div>
    );
  }

  return <CardDiagnosesBlock diagnoses={findings} />;
}

/** Renders the CASEWORK_SUMMARY card part (interviews and follow-ups summary). */
export function renderCaseworkSummaryPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const s = data as CaseworkSummaryPartData;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-foreground">المقابلات الإرشادية</span>
          <StatTile label="الإجمالي" value={s.interviewsTotal} accent className="min-w-[84px] py-1.5 px-3" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 tabular-nums">
            منجزة: {s.interviewsDone}
          </span>
          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-medium text-sky-700 tabular-nums">
            جارية: {s.interviewsInProgress}
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-700 tabular-nums">
            مبرمجة: {s.interviewsScheduled}
          </span>
          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600 tabular-nums">
            ملغاة: {s.interviewsCancelled}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-foreground">حالات المتابعة</span>
          <StatTile label="الإجمالي" value={s.followUpsTotal} accent className="min-w-[84px] py-1.5 px-3" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-medium text-sky-700 tabular-nums">
            مفتوحة: {s.followUpsOpen}
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 tabular-nums">
            محلولة: {s.followUpsResolved}
          </span>
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-medium text-violet-700 tabular-nums">
            محوّلة: {s.followUpsReferred}
          </span>
        </div>
      </div>
    </div>
  );
}

const TERM_BAND_LABELS: Record<BandKey, string> = {
  '18_20': 'ممتاز (18 – 20)',
  '16_18': 'جيد جدًا (16 – 17.99)',
  '14_16': 'جيد (14 – 15.99)',
  '12_14': 'قريب من الجيد (12 – 13.99)',
  '10_12': 'مقبول (10 – 11.99)',
  lt_10: 'دون المعدل (أقل من 10)',
};

const TERM_BAND_BAR_COLOR: Record<BandKey, string> = {
  '18_20': 'bg-emerald-600',
  '16_18': 'bg-emerald-500',
  '14_16': 'bg-teal-500',
  '12_14': 'bg-[#1E293B]',
  '10_12': 'bg-amber-500',
  lt_10: 'bg-rose-500',
};

function countWithPct(count: number | undefined, denom: number | undefined): string {
  if (count === undefined) return '—';
  if (!denom || denom <= 0) return String(count);
  return `${count} (${((count / denom) * 100).toFixed(1)}%)`;
}

function renderTermSingleBlock(row: TermResultRow, allRows: TermResultRow[]): React.ReactNode {
  const isStudent = Boolean(row.ranks) || Boolean(row.subjects);
  const hasGroupMetrics = row.passCount !== undefined || row.below10Count !== undefined;

  if (isStudent) {
    const kpiTiles = [
      { label: 'معدل الفصل', value: formatAverageAr(row.average), highlight: true },
      { label: 'في القسم', value: String(row.ranks?.class ?? row.rank ?? '—') },
      { label: 'في المستوى', value: String(row.ranks?.level ?? '—') },
      { label: 'في الشعبة', value: String(row.ranks?.stream ?? '—') },
      { label: 'في المؤسسة', value: String(row.ranks?.school ?? '—') },
      { label: 'التطور', value: formatDeltaAr(row.progress), valueClass: deltaToneClass(row.progress) },
    ];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {kpiTiles.map((tile) => (
            <div
              key={tile.label}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-center',
                tile.highlight
                  ? 'border-slate-300 bg-slate-100/80 text-slate-900'
                  : 'border-slate-200/80 bg-white text-slate-800',
              )}
            >
              <div className="text-[11px] font-medium text-slate-500">{tile.label}</div>
              <div className={cn('mt-0.5 font-bold tabular-nums', tile.highlight ? 'text-lg' : 'text-base', tile.valueClass)}>
                {tile.value}
              </div>
            </div>
          ))}
        </div>

        {row.subjects && row.subjects.length > 0 && (
          <DataTable
            columns={[
              { key: 'name', header: 'المادة', render: (m) => <span className="font-semibold text-slate-800">{m.nameAr}</span> },
              {
                key: 'mark',
                header: 'العلامة',
                render: (m) => {
                  if (m.mark === null) return <span className="text-slate-400">—</span>;
                  const below = m.mark < 10;
                  return (
                    <span
                      className={cn(
                        'inline-flex rounded-lg border px-2 py-0.5 text-xs font-bold tabular-nums',
                        below
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700',
                      )}
                    >
                      {formatAverageAr(m.mark)}
                    </span>
                  );
                },
              },
              {
                key: 'level',
                header: 'المستوى',
                render: (m) => {
                  if (m.mark === null) return <span className="text-slate-400">—</span>;
                  const pct = Math.min(100, Math.max(0, (m.mark / 20) * 100));
                  const color = m.mark >= 14 ? 'bg-emerald-500' : m.mark >= 10 ? 'bg-[#1E293B]' : 'bg-rose-500';
                  return (
                    <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                      <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
                    </div>
                  );
                },
              },
              { key: 'prev', header: 'السابق', render: (m) => <span className="text-slate-500 tabular-nums">{formatNumber(m.previous)}</span> },
              { key: 'delta', header: 'الفرق', render: (m) => <span className={cn('tabular-nums', deltaToneClass(m.delta))}>{formatDeltaAr(m.delta)}</span> },
            ]}
            rows={row.subjects}
            rowKey={(m) => `${row.term}-${m.subjectCode}`}
          />
        )}
        <CardDiagnosesBlock diagnoses={row.diagnoses} />
      </div>
    );
  }

  const denom = row.withAverage ?? row.headcount;
  const passPct = row.passRate !== null && row.passRate !== undefined ? Math.min(100, Math.max(0, row.passRate)) : null;
  const belowPct = passPct !== null ? Math.max(0, 100 - passPct) : null;

  return (
    <div className="space-y-5">
      {/* KPI Tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-300 bg-slate-100/80 px-3 py-2.5 text-center">
          <div className="text-[11px] font-medium text-slate-500">المعدل</div>
          <div className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">{formatAverageAr(row.average)}</div>
          {row.progress !== null && (
            <div className={cn('text-[11px] font-semibold tabular-nums', row.progress >= 0 ? 'text-emerald-700' : 'text-rose-600')}>
              {formatDeltaAr(row.progress)}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-center">
          <div className="text-[11px] font-medium text-slate-500">التعداد</div>
          <div className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
            {row.headcount !== undefined ? `${row.withAverage ?? row.headcount} / ${row.headcount}` : '—'}
          </div>
          {row.rank !== null && <div className="text-[11px] font-medium text-slate-500">الرتبة: {row.rank}</div>}
        </div>

        {hasGroupMetrics ? (
          <>
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3 py-2.5 text-center">
              <div className="text-[11px] font-medium text-emerald-700">المتحصلون على المعدل</div>
              <div className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
                {countWithPct(row.passCount, denom)}
              </div>
            </div>

            <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 px-3 py-2.5 text-center">
              <div className="text-[11px] font-medium text-rose-700">أقل من 10</div>
              <div className="mt-0.5 text-base font-bold text-rose-600 tabular-nums">
                {countWithPct(row.below10Count, denom)}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 px-3 py-2.5 text-center">
              <div className="text-[11px] font-medium text-amber-800">المعيدون</div>
              <div className="mt-0.5 text-base font-bold text-amber-700 tabular-nums">
                {countWithPct(row.repeaters, row.headcount)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-center">
              <div className="text-[11px] font-medium text-slate-500">أعلى / أدنى</div>
              <div className="mt-0.5 text-sm font-bold text-slate-800 tabular-nums">
                {formatAverageAr(row.highest ?? null)} / {formatAverageAr(row.lowest ?? null)}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3 py-2.5 text-center">
              <div className="text-[11px] font-medium text-emerald-700">نسبة النجاح</div>
              <div className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
                {row.passRate === null ? '—' : formatPercentAr(row.passRate)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-center">
              <div className="text-[11px] font-medium text-slate-500">الرتبة</div>
              <div className="mt-0.5 text-base font-bold text-slate-800 tabular-nums">{row.rank ?? '—'}</div>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-center">
              <div className="text-[11px] font-medium text-slate-500">التطور</div>
              <div className={cn('mt-0.5 text-base font-bold tabular-nums', deltaToneClass(row.progress))}>{formatDeltaAr(row.progress)}</div>
            </div>
          </>
        )}
      </div>

      {/* Visual Charts Section */}
      {(row.bands || passPct !== null || allRows.length > 1) && (
        <div className="grid gap-4 lg:grid-cols-12">
          {row.bands && (
            <div className="lg:col-span-7 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-900">توزيع التلاميذ حسب الفئات</h4>
                <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                  عتبة النجاح: 10.00
                </span>
              </div>
              <div className="space-y-2.5">
                {GRADE_BANDS.map((b) => {
                  const cell = row.bands![b.key] ?? { count: 0, pct: 0 };
                  const width = Math.min(100, Math.max(0, cell.pct));
                  return (
                    <div key={b.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">{TERM_BAND_LABELS[b.key]}</span>
                        <span className="font-medium text-slate-600 tabular-nums">
                          {cell.count} ({formatPercentAr(cell.pct)})
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                        <div
                          className={cn('h-full rounded-full transition-[width] duration-300', TERM_BAND_BAR_COLOR[b.key])}
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className={cn('space-y-4', row.bands ? 'lg:col-span-5' : 'lg:col-span-12')}>
            {passPct !== null && belowPct !== null && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>نسبة النجاح مقابل دون المعدل</span>
                  <span className="text-emerald-700 tabular-nums">{formatPercentAr(passPct)}</span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${passPct}%` }} />
                  <div className="h-full bg-rose-500 transition-[width] duration-300" style={{ width: `${belowPct}%` }} />
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 tabular-nums">
                    <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    ناجحون: {formatPercentAr(passPct)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-rose-600 tabular-nums">
                    <span className="size-2 rounded-full bg-rose-500" aria-hidden="true" />
                    أقل من 10: {formatPercentAr(belowPct)}
                  </span>
                </div>
              </div>
            )}

            {allRows.length > 1 && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-800">مقارنة المعدل عبر الفصول</h4>
                <div className="space-y-2">
                  {allRows.map((r) => {
                    const width = r.average !== null ? Math.min(100, Math.max(0, (r.average / 20) * 100)) : 0;
                    const active = r.term === row.term;
                    return (
                      <div key={r.term} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className={cn('font-semibold', active ? 'text-slate-900' : 'text-slate-600')}>
                            {TERM_KEY_AR[r.term]}
                          </span>
                          <span className="font-bold text-slate-800 tabular-nums">{formatAverageAr(r.average)}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                          <div
                            className={cn('h-full rounded-full transition-[width] duration-300', active ? 'bg-[#1E293B]' : 'bg-blue-600')}
                            style={{ width: `${width}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Gender Breakdown (Establishment) */}
      {row.byGender && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-800">التفصيل حسب الجنس</h4>
          <DataTable
            columns={[
              { key: 'label', header: 'الفئة', render: (g) => <span className="font-semibold">{g.label}</span> },
              { key: 'count', header: 'التعداد', render: (g) => `${g.stats.withAverage} / ${g.stats.headcount}` },
              { key: 'avg', header: 'المعدل', render: (g) => <span className="font-bold tabular-nums">{formatAverageAr(g.stats.average)}</span> },
              { key: 'pass', header: 'نسبة النجاح', render: (g) => <span className="font-semibold text-emerald-700 tabular-nums">{g.stats.passRate === null ? '—' : formatPercentAr(g.stats.passRate)}</span> },
              { key: 'below10', header: 'أقل من 10', render: (g) => <span className="font-semibold text-rose-600 tabular-nums">{g.stats.below10Count}</span> },
              { key: 'repeaters', header: 'المعيدون', render: (g) => g.stats.repeaters },
            ]}
            rows={[
              { key: 'M', label: 'الذكور', stats: row.byGender.M },
              { key: 'F', label: 'الإناث', stats: row.byGender.F },
            ]}
            rowKey={(g) => `${row.term}-${g.key}`}
          />
        </div>
      )}

      {/* Per-Subject Analysis (Class, Level, Stream, Establishment) */}
      {row.groupSubjects && row.groupSubjects.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-800">تحليل النتائج حسب المواد</h4>
          <DataTable
            columns={[
              { key: 'name', header: 'المادة', render: (s) => <span className="font-semibold text-slate-800">{s.nameAr}</span> },
              { key: 'count', header: 'عدد العلامات', render: (s) => <span className="tabular-nums text-slate-700">{s.count}</span> },
              {
                key: 'mean',
                header: 'المعدل',
                render: (s) => {
                  if (s.mean === null) return '—';
                  const below = s.mean < 10;
                  return (
                    <span
                      className={cn(
                        'inline-flex rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums',
                        below ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
                      )}
                    >
                      {formatAverageAr(s.mean)}
                    </span>
                  );
                },
              },
              {
                key: 'pass',
                header: 'نسبة النجاح (≥ 10)',
                render: (s) => {
                  if (s.passRate === null) return '—';
                  const pct = Math.min(100, Math.max(0, Math.round(s.passRate)));
                  const below = pct < 50;
                  return (
                    <div className="flex items-center gap-2 min-w-[120px]">
                      <span className="w-10 text-xs font-semibold text-slate-700 tabular-nums">
                        {formatPercentAr(s.passRate)}
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn('h-full rounded-full', below ? 'bg-rose-500' : 'bg-emerald-500')}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                },
              },
              { key: 'rank', header: 'الرتبة', render: (s) => <span className="font-semibold tabular-nums">{s.rank ?? '—'}</span> },
              { key: 'progress', header: 'التطور', render: (s) => <span className={cn('tabular-nums', deltaToneClass(s.progress))}>{formatDeltaAr(s.progress)}</span> },
            ]}
            rows={row.groupSubjects}
            rowKey={(s) => `${row.term}-${s.subjectCode}`}
          />
        </div>
      )}
      <CardDiagnosesBlock diagnoses={row.diagnoses} />
    </div>
  );
}

function TermResultsView({ rows }: { rows: TermResultRow[] }) {
  const [selectedTerm, setSelectedTerm] = useState<string>(rows[rows.length - 1]?.term ?? 'T1');
  const activeRow = rows.find((r) => r.term === selectedTerm) ?? rows[rows.length - 1]!;

  return (
    <div className="space-y-4">
      {rows.length > 1 && (
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1 w-fit">
          {rows.map((r) => {
            const label = r.term === 'ANNUAL' ? 'التحليل السنوي' : TERM_KEY_AR[r.term];
            const active = activeRow.term === r.term;
            return (
              <button
                key={r.term}
                type="button"
                onClick={() => setSelectedTerm(r.term)}
                className={cn(
                  'rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
                  active ? 'bg-[#1E293B] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {renderTermSingleBlock(activeRow, rows)}
    </div>
  );
}

/** Renders the TERM_RESULTS card part with term switcher pills and full term indicators. */
export function renderTermResultsPart(data: unknown): React.ReactNode {
  if (!data || typeof data !== 'object') return null;
  const rows = (data as TermResultsPartData).rows ?? [];
  if (rows.length === 0) {
    return <div className="py-6 text-center text-xs text-muted-foreground">لا توجد نتائج فصلية محفوظة.</div>;
  }
  return <TermResultsView rows={rows} />;
}

/** Registry mapping part key to renderer function. */
export const CARD_PART_RENDERERS: Record<string, (data: unknown) => React.ReactNode> = {
  CASEWORK_SUMMARY: renderCaseworkSummaryPart,
  GRADES: renderGradesPart,
  PAST_SCHOOLING: renderPastSchoolingPart,
  TERM_RESULTS: renderTermResultsPart,
  ORIENTATION: renderOrientationPart,
  PROGRESSIVE: renderProgressivePart,
  EDUCATIONAL_ORGANIZATION: renderOrganizationPart,
};

/** Display title per part key, overriding the stored one (the grades card reflects last year's results). */
const CARD_PART_TITLES_AR: Record<string, string> = {
  GRADES: 'الماضي الدراسي',
};

/**
 * Renders an ordered list of card parts, skipping unknown keys.
 * Each recognized part is wrapped in a CardSection with the part's titleAr.
 */
export function renderParts(parts: CardPart[] | undefined | null): React.ReactNode {
  if (!parts || parts.length === 0) return null;

  const hasGrades = parts.some((p) => p.key === 'GRADES');
  const pastSchoolingPart = parts.find((p) => p.key === 'PAST_SCHOOLING');
  const pastSchoolingData = pastSchoolingPart?.data as PastSchoolingPartData | undefined;

  const renderedItems: RenderedCardPart[] = parts.flatMap((part) => {
    if (part.key === 'PAST_SCHOOLING' && hasGrades) return [];
    const renderer = CARD_PART_RENDERERS[part.key];
    if (!renderer) return [];
    const content =
      part.key === 'GRADES' ? renderGradesPart(part.data, pastSchoolingData) : renderer(part.data);
    if (content === null || content === undefined) return [];
    return [
      {
        part,
        title: CARD_PART_TITLES_AR[part.key] ?? part.titleAr,
        content,
      },
    ];
  });

  if (renderedItems.length === 0) return null;

  return <CardPartsWorkspace items={renderedItems} />;
}
