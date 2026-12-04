'use client';

import { useState } from 'react';
import {
  type OrientationOverrideView,
  OVERRIDE_PHASE_AR,
  PLACEMENT_OUTCOME_AR,
  PRE_ORIENTATION_STATUS_AR,
  type PreOrientationResult,
  type PreOrientationStationDiff,
  type StudentOrientationRow,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PreOrientationDiff } from './PreOrientationDiff';

type Tab = 'proposals' | 'distribution' | 'diagnoses' | 'diff';

const fmt = (n: number | null) => (n === null ? '—' : n.toFixed(2));

function ProposalsTable({
  students,
  overrides,
  canEdit,
  onOverride,
  onDeleteOverride,
}: {
  students: StudentOrientationRow[];
  overrides: OrientationOverrideView[];
  canEdit: boolean;
  onOverride: (row: StudentOrientationRow) => void;
  onDeleteOverride: (overrideId: number) => void;
}) {
  const byStudent = new Map<number, OrientationOverrideView[]>();
  for (const o of overrides) byStudent.set(o.studentId, [...(byStudent.get(o.studentId) ?? []), o]);
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-sm">
        <caption className="sr-only">اقتراح كل تلميذ</caption>
        <thead className="bg-slate-50 text-xs text-slate-600">
          <tr>
            <th scope="col" className="px-3 py-2 text-start">التلميذ</th>
            <th scope="col" className="px-3 py-2 text-start">الحالة</th>
            <th scope="col" className="px-3 py-2 text-start">المعدل</th>
            <th scope="col" className="px-3 py-2 text-start">الاقتراح</th>
            <th scope="col" className="px-3 py-2 text-start">لماذا</th>
            <th scope="col" className="px-3 py-2 text-start">التعديلات</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.studentId} className="border-t border-slate-100 align-top">
              <td className="px-3 py-2">
                {s.nameAr} <span className="text-xs text-slate-500">({s.classCode})</span>
              </td>
              <td className="px-3 py-2 text-xs">
                {PRE_ORIENTATION_STATUS_AR[s.status]}
                {s.missingInfo.length > 0 && <div className="text-amber-700">{s.missingInfo.join('، ')}</div>}
              </td>
              <td className="px-3 py-2 tabular-nums">{fmt(s.generalAverage)}</td>
              <td className="px-3 py-2">
                {s.proposedOptionNameAr ?? 'بلا اقتراح'}
                {s.outsideWishes && <span className="ms-1 text-xs text-amber-700">(خارج الرغبات)</span>}
              </td>
              <td className="px-3 py-2 text-xs text-slate-600">{s.proposalWhyAr}</td>
              <td className="px-3 py-2 text-xs">
                <ul className="space-y-1">
                  {(byStudent.get(s.studentId) ?? []).map((o) => (
                    <li key={o.id ?? o.phase} className="flex items-center gap-1">
                      <span>
                        {OVERRIDE_PHASE_AR[o.phase]}: {o.reasonAr}
                      </span>
                      {canEdit && o.id !== undefined && (
                        <button
                          type="button"
                          onClick={() => onDeleteOverride(o.id!)}
                          className="rounded px-1 text-destructive underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          حذف
                        </button>
                      )}
                    </li>
                  ))}
                  {s.invalidOverrides.map((i) => (
                    <li key={`invalid-${i.phase}`} className="text-destructive">
                      {OVERRIDE_PHASE_AR[i.phase]}: {i.reason}
                    </li>
                  ))}
                </ul>
                {canEdit && (
                  <Button type="button" size="sm" variant="outline" className="mt-1" onClick={() => onOverride(s)}>
                    تعديل
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DistributionView({ result }: { result: PreOrientationResult }) {
  const nameOf = new Map(result.students.map((s) => [s.studentId, s.nameAr]));
  return (
    <div className="space-y-3">
      {result.streams.map((st) => (
        <section key={st.optionId} className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="text-sm font-semibold text-slate-800">{st.nameAr}</h3>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
            <div><dt className="text-slate-500">المقاعد</dt><dd className="tabular-nums">{st.seats}</dd></div>
            <div><dt className="text-slate-500">الموجّهون</dt><dd className="tabular-nums">{st.totalAdmitted}</dd></div>
            <div><dt className="text-slate-500">في الانتظار</dt><dd className="tabular-nums">{st.waitingCount}</dd></div>
            <div><dt className="text-slate-500">معدل الإغلاق</dt><dd className="tabular-nums">{fmt(st.cutoff)}</dd></div>
            <div><dt className="text-slate-500">بالتعديل</dt><dd className="tabular-nums">{st.fixedCount}</dd></div>
          </dl>
          {st.overCapacity && <p className="mt-1 text-xs text-amber-700">تجاوز عدد المقاعد بسبب تعديلات التوزيع.</p>}
          {st.admittedStudentIds.length > 0 && (
            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              {st.admittedStudentIds.map((id) => nameOf.get(id) ?? String(id)).join('، ')}
            </p>
          )}
        </section>
      ))}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <caption className="sr-only">توزيع كل تلميذ</caption>
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              <th scope="col" className="px-3 py-2 text-start">التلميذ</th>
              <th scope="col" className="px-3 py-2 text-start">النتيجة</th>
              <th scope="col" className="px-3 py-2 text-start">الشعبة</th>
              <th scope="col" className="px-3 py-2 text-start">لماذا</th>
            </tr>
          </thead>
          <tbody>
            {result.students.map((s) => (
              <tr key={s.studentId} className="border-t border-slate-100 align-top">
                <td className="px-3 py-2">{s.nameAr}</td>
                <td className="px-3 py-2 text-xs">{PLACEMENT_OUTCOME_AR[s.placementOutcome]}</td>
                <td className="px-3 py-2">
                  {s.placedOptionNameAr ?? '—'}
                  {s.grantedWishRank > 0 && <span className="ms-1 text-xs text-slate-500">(الرغبة {s.grantedWishRank})</span>}
                </td>
                <td className="px-3 py-2 text-xs text-slate-600">{s.distributionWhyAr}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Group and interview actions; given only for a finalized station, whose copy the API acts on. */
export interface DiagnosisActions {
  onAcceptGroup: (ruleId: number) => void;
  onPlanInterview: (ruleId: number, studentId: number) => void;
  busy: boolean;
}

function DiagnosesView({ result, actions }: { result: PreOrientationResult; actions?: DiagnosisActions }) {
  if (result.byDiagnosis.length === 0) return <p className="text-sm text-slate-500">لا توجد تشخيصات.</p>;
  /** The first student rule of this diagnosis that matched the student: the interview's source. */
  const ruleFor = (diagnosisId: number, studentId: number) =>
    result.findings.find(
      (f) => f.diagnosis.id === diagnosisId && f.target.kind === 'STUDENT' && Number(f.target.id) === studentId,
    )?.ruleId;
  return (
    <div className="space-y-3">
      {!actions && (
        <p className="text-xs text-slate-500">إنشاء الأفواج وبرمجة المقابلات متاحان بعد اعتماد النتيجة.</p>
      )}
      {result.proposedGroups.length > 0 && (
        <section aria-labelledby="po-groups-title" className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 id="po-groups-title" className="text-sm font-semibold text-slate-800">
            الأفواج المقترحة
          </h3>
          <ul className="mt-2 space-y-1 text-xs">
            {result.proposedGroups.map((g) => (
              <li key={g.ruleId} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {g.nameAr} <span className="text-slate-500">({g.studentIds.length})</span>
                </span>
                {actions && (
                  <Button type="button" size="sm" variant="outline" disabled={actions.busy} onClick={() => actions.onAcceptGroup(g.ruleId)}>
                    إنشاء الفوج
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    <ul className="space-y-3">
      {result.byDiagnosis.map((group) => (
        <li key={group.diagnosis.id} className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="text-sm font-semibold text-slate-800">
            {group.diagnosis.titleAr}{' '}
            <span className="text-xs text-slate-500">({group.students.length + group.others.length})</span>
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-slate-700">
            {group.students.map((st) => {
              const ruleId = ruleFor(group.diagnosis.id, st.studentId);
              return (
                <li key={`s-${st.studentId}`} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-medium">{st.nameAr}</span> — {st.whyAr.join('؛ ')}
                  </span>
                  {actions && ruleId !== undefined && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={actions.busy}
                      onClick={() => actions.onPlanInterview(ruleId, st.studentId)}
                    >
                      برمجة مقابلة
                    </Button>
                  )}
                </li>
              );
            })}
            {group.others.map((f) => (
              <li key={`${f.ruleId}-${f.target.kind}-${f.target.id}`}>
                <span className="font-medium">{f.target.labelAr}</span> — {f.whyAr}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
    </div>
  );
}

/** The three views of a station's result (proposal, distribution, diagnoses), plus the ف1 → ف2 diff. */
export function PreOrientationResults({
  result,
  overrides,
  diff,
  canEdit,
  onOverride,
  onDeleteOverride,
  actions,
}: {
  result: PreOrientationResult;
  overrides: OrientationOverrideView[];
  diff: PreOrientationStationDiff | null;
  canEdit: boolean;
  onOverride: (row: StudentOrientationRow) => void;
  onDeleteOverride: (overrideId: number) => void;
  actions?: DiagnosisActions;
}) {
  const [tab, setTab] = useState<Tab>('proposals');
  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'proposals', label: 'الاقتراح' },
    { key: 'distribution', label: 'التوزيع' },
    { key: 'diagnoses', label: `التشخيصات (${result.findings.length})` },
    ...(diff ? [{ key: 'diff' as const, label: 'مقارنة ف1 ← ف2' }] : []),
  ];
  const active = tabs.some((t) => t.key === tab) ? tab : 'proposals';
  const c = result.statusCounts;

  return (
    <section aria-label="نتيجة المحطة" className="space-y-3">
      <p className="text-xs text-slate-600">
        {c.total} تلميذًا: {c.CANDIDATE} مترشحًا، {c.placed} موجّهًا، {c.waiting} في الانتظار، {c.INCOMPLETE} ببيانات ناقصة،{' '}
        {c.NO_WISHES} دون رغبات، {c.EXPECTED_REPEAT} إعادة متوقعة، {c.EXPECTED_LEAVE} مغادرة متوقعة.
      </p>
      {result.warnings.length > 0 && (
        <ul className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {result.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <div role="tablist" aria-label="عروض النتيجة" className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'rounded-lg px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active === t.key ? 'bg-[#1E293B] text-white' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {active === 'proposals' && (
        <ProposalsTable
          students={result.students}
          overrides={overrides}
          canEdit={canEdit}
          onOverride={onOverride}
          onDeleteOverride={onDeleteOverride}
        />
      )}
      {active === 'distribution' && <DistributionView result={result} />}
      {active === 'diagnoses' && <DiagnosesView result={result} actions={actions} />}
      {active === 'diff' && diff && <PreOrientationDiff diff={diff} />}
    </section>
  );
}
