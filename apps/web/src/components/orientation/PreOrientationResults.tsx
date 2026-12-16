'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  GitCompareArrows,
  LayoutGrid,
  ListChecks,
  Search,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  formatClassCodeAr,
  type HandledActionLink,
  type OrientationOverrideView,
  OVERRIDE_PHASE_AR,
  PLACEMENT_OUTCOME_AR,
  PRE_ORIENTATION_STATUS_AR,
  type PreOrientationResult,
  type PreOrientationStationDiff,
  type PreOrientationStudentStatus,
  type StudentOrientationRow,
} from '@oriachad/shared';
import { ListPage, ListPageKpiCard, ListPageKpiRow } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import { PreOrientationChartsCard } from './PreOrientationChartsCard';
import { PreOrientationDiff } from './PreOrientationDiff';

type Tab = 'proposals' | 'distribution' | 'diagnoses' | 'diff';

const fmt = (n: number | null) => (n === null ? '—' : n.toFixed(2));

const STATUS_BADGE: Record<PreOrientationStudentStatus, string> = {
  CANDIDATE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  INCOMPLETE: 'border-amber-200 bg-amber-50 text-amber-800',
  NO_WISHES: 'border-amber-200 bg-amber-50 text-amber-800',
  NO_STREAM_WISH: 'border-amber-200 bg-amber-50 text-amber-800',
  EXPECTED_REPEAT: 'border-rose-200 bg-rose-50 text-rose-700',
  EXPECTED_LEAVE: 'border-slate-200 bg-slate-100 text-slate-700',
};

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
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const classCodes = useMemo(
    () => Array.from(new Set(students.map((s) => s.classCode))).sort(),
    [students],
  );

  const byStudent = useMemo(() => {
    const m = new Map<number, OrientationOverrideView[]>();
    for (const o of overrides) m.set(o.studentId, [...(m.get(o.studentId) ?? []), o]);
    return m;
  }, [overrides]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'ALL' && s.classCode !== classFilter) return false;
      if (statusFilter === 'OUTSIDE_WISHES' && !s.outsideWishes) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'OUTSIDE_WISHES' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.nameAr.toLowerCase().includes(q) ||
        s.classCode.toLowerCase().includes(q) ||
        formatClassCodeAr(s.classCode).toLowerCase().includes(q) ||
        (s.proposedOptionNameAr ?? '').toLowerCase().includes(q)
      );
    });
  }, [students, query, classFilter, statusFilter]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث بالاسم أو القسم أو الشعبة…"
              aria-label="بحث في اقتراحات التلاميذ"
              className="h-9 w-56 sm:w-64 rounded-xl border border-slate-200 bg-white pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          {classCodes.length > 1 && (
            <select
              aria-label="تصفية حسب القسم"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="ALL">كل الأقسام</option>
              {classCodes.map((code) => (
                <option key={code} value={code}>
                  {formatClassCodeAr(code)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="تصفية حسب الحالة" className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
            {(
              [
                ['ALL', `الكل (${students.length})`],
                ['CANDIDATE', 'مترشح'],
                ['NO_WISHES', 'دون رغبات'],
                ['OUTSIDE_WISHES', 'خارج الرغبات'],
                ['INCOMPLETE', 'بيانات ناقصة'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={cn(
                  'whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  statusFilter === key
                    ? 'bg-[#1E293B] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full text-sm">
          <caption className="sr-only">اقتراح كل تلميذ</caption>
          <thead className="bg-slate-50/80 text-xs font-semibold text-slate-600">
            <tr>
              <th scope="col" className="min-w-[170px] px-3 py-2.5 text-start">التلميذ</th>
              <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-start">الحالة</th>
              <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-start">المعدل</th>
              <th scope="col" className="min-w-[160px] px-3 py-2.5 text-start">الاقتراح</th>
              <th scope="col" className="min-w-[240px] px-3 py-2.5 text-start">تعليل الاقتراح (لماذا)</th>
              <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-start">التعديلات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <tr key={s.studentId} className="align-middle transition-colors hover:bg-slate-50/60">
                <td className="px-3 py-2.5">
                  <div className="font-semibold text-slate-900">{s.nameAr}</div>
                  <div className="text-[11px] text-slate-400">{formatClassCodeAr(s.classCode)}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                  <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 font-semibold', STATUS_BADGE[s.status])}>
                    {PRE_ORIENTATION_STATUS_AR[s.status]}
                  </span>
                  {s.missingInfo.length > 0 && <div className="mt-1 text-[11px] text-amber-700">{s.missingInfo.join('، ')}</div>}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 font-bold tabular-nums text-slate-800">{fmt(s.generalAverage)}</td>
                <td className="px-3 py-2.5">
                  <span className={cn(s.proposedOptionNameAr ? 'font-semibold text-slate-900' : 'text-xs text-slate-400')}>
                    {s.proposedOptionNameAr ?? 'بلا اقتراح'}
                  </span>
                  {s.outsideWishes && (
                    <span className="ms-1.5 inline-flex whitespace-nowrap rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                      خارج الرغبات
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-xs leading-relaxed text-slate-600">{s.proposalWhyAr}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                  <ul className="space-y-1">
                    {(byStudent.get(s.studentId) ?? []).map((o) => (
                      <li key={o.id ?? o.phase} className="flex items-center gap-1.5">
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-700">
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
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canEdit && (
                      <Button type="button" size="sm" variant="outline" className="h-7 whitespace-nowrap rounded-lg text-xs" onClick={() => onOverride(s)}>
                        تعديل
                      </Button>
                    )}
                    {s.status === 'NO_WISHES' && (
                      <Link
                        href="/orientation/desires/entry"
                        className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <span>إدخال الرغبات</span>
                        <ArrowLeft className="size-3" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                  لا توجد نتائج مطابقة للبحث أو التصفية.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-3 py-2 text-[11px] text-slate-500">
          <span>
            عرض {filtered.length} من أصل {students.length} تلميذًا
          </span>
          {canEdit && <span>انقر على «تعديل» لإجراء استثناء تربوي مبرر</span>}
        </div>
      </div>
    </div>
  );
}

function DistributionView({ result }: { result: PreOrientationResult }) {
  const [selectedStreamId, setSelectedStreamId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'PLACED' | 'WAITING' | 'NOT_CANDIDATE'>('ALL');
  const nameOf = useMemo(() => new Map(result.students.map((s) => [s.studentId, s.nameAr])), [result.students]);

  const visibleStreams = useMemo(() => {
    if (result.students.length === 0) return result.streams;
    const presentKeys = new Set(
      result.students.map((s) => `${s.levelCode}|${s.sourceStreamCode ?? ''}`),
    );
    return result.streams.filter((st) =>
      presentKeys.has(`${st.levelCode}|${st.sourceStreamCode ?? ''}`),
    );
  }, [result.streams, result.students]);

  const selectedStream = useMemo(
    () => visibleStreams.find((st) => st.optionId === selectedStreamId) ?? null,
    [visibleStreams, selectedStreamId],
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return result.students.filter((s) => {
      if (selectedStream) {
        const matchesPlaced = s.placedOptionId === selectedStream.optionId;
        const matchesAdmitted = selectedStream.admittedStudentIds.includes(s.studentId);
        if (!matchesPlaced && !matchesAdmitted) return false;
      }
      if (outcomeFilter !== 'ALL' && s.placementOutcome !== outcomeFilter) return false;
      if (!q) return true;
      return (
        s.nameAr.toLowerCase().includes(q) ||
        s.classCode.toLowerCase().includes(q) ||
        formatClassCodeAr(s.classCode).toLowerCase().includes(q) ||
        (s.placedOptionNameAr ?? '').toLowerCase().includes(q)
      );
    });
  }, [result.students, selectedStream, outcomeFilter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-700">
          توزيع المقاعد حسب الشعب (انقر على بطاقة الشعبة لتصفية الجدول أدناه)
        </p>
        {selectedStream && (
          <button
            type="button"
            onClick={() => setSelectedStreamId(null)}
            className="text-xs font-semibold text-slate-600 underline hover:text-slate-900"
          >
            إظهار كل الشعب
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {visibleStreams.map((st) => {
          const fillPct = st.seats > 0 ? Math.min(100, Math.round((st.totalAdmitted / st.seats) * 100)) : 0;
          const isSelected = selectedStreamId === st.optionId;
          return (
            <section
              key={st.optionId}
              onClick={() => setSelectedStreamId((prev) => (prev === st.optionId ? null : st.optionId))}
              className={cn(
                'cursor-pointer rounded-xl border p-4 transition-colors',
                isSelected
                  ? 'border-[#1E293B] bg-slate-50/90 ring-1 ring-[#1E293B]'
                  : 'border-slate-200/80 bg-slate-50/40 hover:border-slate-300',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{st.nameAr}</h3>
                <span className="text-xs font-semibold tabular-nums text-emerald-700">
                  {st.totalAdmitted} / {st.seats} ({fillPct}%)
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={cn(
                    'h-full rounded-full transition-[width]',
                    st.overCapacity ? 'bg-amber-500' : 'bg-emerald-600',
                  )}
                  style={{ width: `${fillPct}%` }}
                />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                <div className="rounded-lg border border-slate-100 bg-white p-2">
                  <dt className="text-slate-500">المقاعد</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900">{st.seats}</dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-white p-2">
                  <dt className="text-slate-500">الموجّهون</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-emerald-700">{st.totalAdmitted}</dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-white p-2">
                  <dt className="text-slate-500">في الانتظار</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-amber-700">{st.waitingCount}</dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-white p-2">
                  <dt className="text-slate-500">معدل الإغلاق</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900">{fmt(st.cutoff)}</dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-white p-2">
                  <dt className="text-slate-500">بالتعديل</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900">{st.fixedCount}</dd>
                </div>
              </dl>
              {st.overCapacity && <p className="mt-2 text-xs font-medium text-amber-700">تجاوز عدد المقاعد بسبب تعديلات التوزيع.</p>}
              {st.admittedStudentIds.length > 0 && (
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                  {st.admittedStudentIds.map((id) => nameOf.get(id) ?? String(id)).join('، ')}
                </p>
              )}
            </section>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="relative">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث باسم التلميذ أو الشعبة…"
            aria-label="بحث في توزيع التلاميذ"
            className="h-9 w-56 sm:w-64 rounded-xl border border-slate-200 bg-white pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <div role="group" aria-label="تصفية حسب نتيجة التوزيع" className="inline-flex rounded-xl bg-slate-100 p-1">
          {(
            [
              ['ALL', 'الكل'],
              ['PLACED', 'موجّه'],
              ['WAITING', 'في الانتظار'],
              ['NOT_CANDIDATE', 'خارج التوزيع'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setOutcomeFilter(key)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                outcomeFilter === key
                  ? 'bg-[#1E293B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full text-sm">
          <caption className="sr-only">توزيع كل تلميذ</caption>
          <thead className="bg-slate-50/80 text-xs font-semibold text-slate-600">
            <tr>
              <th scope="col" className="px-3 py-2.5 text-start">التلميذ</th>
              <th scope="col" className="px-3 py-2.5 text-start">النتيجة</th>
              <th scope="col" className="px-3 py-2.5 text-start">الشعبة</th>
              <th scope="col" className="px-3 py-2.5 text-start">لماذا</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredStudents.map((s) => (
              <tr key={s.studentId} className="align-top transition-colors hover:bg-slate-50/50">
                <td className="px-3 py-2.5 font-medium text-slate-900">
                  {s.nameAr} <span className="text-xs font-normal text-slate-500">({formatClassCodeAr(s.classCode)})</span>
                </td>
                <td className="px-3 py-2.5 text-xs">
                  <span
                    className={cn(
                      'inline-flex rounded-lg border px-2 py-0.5 font-medium',
                      s.placementOutcome === 'PLACED'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : s.placementOutcome === 'WAITING'
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-slate-200 bg-slate-100 text-slate-700',
                    )}
                  >
                    {PLACEMENT_OUTCOME_AR[s.placementOutcome]}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-medium text-slate-800">
                  {s.placedOptionNameAr ?? '—'}
                  {s.grantedWishRank > 0 && <span className="ms-1 text-xs font-normal text-slate-500">(الرغبة {s.grantedWishRank})</span>}
                </td>
                <td className="px-3 py-2.5 text-xs text-slate-600">{s.distributionWhyAr}</td>
              </tr>
            ))}
            {filteredStudents.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                  لا توجد نتائج مطابقة للبحث أو التصفية.
                </td>
              </tr>
            )}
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

function DiagnosesView({
  result,
  handledLinks,
  createdGroups,
  actions,
}: {
  result: PreOrientationResult;
  handledLinks?: Record<string, HandledActionLink>;
  createdGroups?: Record<string, number>;
  actions?: DiagnosisActions;
}) {
  const [pendingInterview, setPendingInterview] = useState<{
    ruleId: number;
    studentId: number;
    studentName: string;
    diagnosisTitle: string;
  } | null>(null);

  if (result.byDiagnosis.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <span className="mb-3 inline-flex size-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
          <Stethoscope className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-bold text-slate-900">لا توجد تشخيصات.</p>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          يمكنك ضبط شروط تشخيص تلقائي لرصد التباين بين رغبات التلاميذ وملمحهم الدراسي أو الحالات التي تحتاج لمقابلة توجيه فردية.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/casework/catalogue"
            className="inline-flex h-8 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            دليل التشخيص
          </Link>
        </div>
      </div>
    );
  }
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
            {result.proposedGroups.map((g) => {
              const createdGroupId = createdGroups?.[String(g.ruleId)];
              return (
                <li key={g.ruleId} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {g.nameAr} <span className="text-slate-500">({g.studentIds.length})</span>
                  </span>
                  {createdGroupId ? (
                    <Link
                      href={`/casework/groups/${createdGroupId}`}
                      className="inline-flex h-8 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      عرض المجموعة
                    </Link>
                  ) : (
                    actions && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actions.busy}
                        onClick={() => actions.onAcceptGroup(g.ruleId)}
                      >
                        إنشاء الفوج
                      </Button>
                    )
                  )}
                </li>
              );
            })}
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
              const link = handledLinks?.[`${st.studentId}:${group.diagnosis.id}`];
              return (
                <li key={`s-${st.studentId}`} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-medium">{st.nameAr}</span> — {st.whyAr.join('؛ ')}
                  </span>
                  {actions && ruleId !== undefined && (
                    link?.interviewId ? (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="h-7 rounded-lg border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <Link href={`/casework/interviews/${link.interviewId}`}>
                          عرض المقابلة
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={actions.busy}
                        onClick={() =>
                          setPendingInterview({
                            ruleId,
                            studentId: st.studentId,
                            studentName: st.nameAr,
                            diagnosisTitle: group.diagnosis.titleAr,
                          })
                        }
                      >
                        برمجة مقابلة
                      </Button>
                    )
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

    <ConfirmDialog
      open={pendingInterview !== null}
      onOpenChange={(open) => !open && setPendingInterview(null)}
      title="تأكيد برمجة مقابلة"
      description={
        pendingInterview
          ? `سيتم برمجة مقابلة فردية للتلميذ ${pendingInterview.studentName} بخصوص «${pendingInterview.diagnosisTitle}».`
          : ''
      }
      confirmLabel="تأكيد البرمجة"
      busy={actions?.busy}
      onConfirm={() => {
        if (!pendingInterview || !actions) return;
        const act = pendingInterview;
        setPendingInterview(null);
        actions.onPlanInterview(act.ruleId, act.studentId);
      }}
    />
    </div>
  );
}

/** The three views of a station's result (proposal, distribution, diagnoses), plus the ف1 → ف2 diff. */
export function PreOrientationResults({
  result,
  overrides,
  diff,
  handledLinks,
  createdGroups,
  canEdit,
  onOverride,
  onDeleteOverride,
  actions,
}: {
  result: PreOrientationResult;
  overrides: OrientationOverrideView[];
  diff: PreOrientationStationDiff | null;
  handledLinks?: Record<string, HandledActionLink>;
  createdGroups?: Record<string, number>;
  canEdit: boolean;
  onOverride: (row: StudentOrientationRow) => void;
  onDeleteOverride: (overrideId: number) => void;
  actions?: DiagnosisActions;
}) {
  const [tab, setTab] = useState<Tab>('proposals');
  const tabs: Array<{ key: Tab; label: string; count?: number; icon: React.ReactNode }> = [
    { key: 'proposals', label: 'الاقتراح', count: result.students.length, icon: <ListChecks className="size-3.5" aria-hidden="true" /> },
    { key: 'distribution', label: 'التوزيع', count: result.streams.length, icon: <LayoutGrid className="size-3.5" aria-hidden="true" /> },
    { key: 'diagnoses', label: `التشخيصات (${result.findings.length})`, icon: <Stethoscope className="size-3.5" aria-hidden="true" /> },
    ...(diff ? [{ key: 'diff' as const, label: 'مقارنة ف1 ← ف2', icon: <GitCompareArrows className="size-3.5" aria-hidden="true" /> }] : []),
  ];
  const active = tabs.some((t) => t.key === tab) ? tab : 'proposals';
  const c = result.statusCounts;
  const specialCount = c.INCOMPLETE + c.NO_WISHES + c.EXPECTED_REPEAT + c.EXPECTED_LEAVE;
  const placedPct = c.CANDIDATE > 0 ? Math.round((c.placed / c.CANDIDATE) * 100) : 0;

  return (
    <section aria-label="نتيجة المحطة" className="space-y-4">
      <ListPageKpiRow columns={4}>
        <ListPageKpiCard
          label="إجمالي التلاميذ"
          value={c.total}
          hint={`${c.CANDIDATE} مترشحًا للتوجيه`}
          tone="sky"
          icon={<Users className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="الموجّهون"
          value={c.placed}
          hint={`${placedPct}% من المترشحين`}
          tone="emerald"
          icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="في الانتظار"
          value={c.waiting}
          tone={c.waiting > 0 ? 'amber' : 'slate'}
          icon={<Clock className="size-4" aria-hidden="true" />}
        />
        <ListPageKpiCard
          label="حالات خاصة / ناقصة"
          value={specialCount}
          hint={`${c.INCOMPLETE} ناقصة · ${c.NO_WISHES} دون رغبات`}
          tone={specialCount > 0 ? 'rose' : 'slate'}
          icon={<AlertTriangle className="size-4" aria-hidden="true" />}
        />
      </ListPageKpiRow>

      <PreOrientationChartsCard result={result} />

      {result.warnings.length > 0 && (
        <ul className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {result.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <ListPage.Card>
        <div role="tablist" aria-label="عروض النتيجة" className="flex flex-wrap gap-1 border-b border-slate-100 px-3 pt-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active === t.key
                  ? 'border-[#1E293B] text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800',
              )}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span
                  aria-hidden="true"
                  className="inline-flex min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600"
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="p-4">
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
          {active === 'diagnoses' && (
            <DiagnosesView
              result={result}
              handledLinks={handledLinks}
              createdGroups={createdGroups}
              actions={actions}
            />
          )}
          {active === 'diff' && diff && <PreOrientationDiff diff={diff} />}
        </div>
      </ListPage.Card>
    </section>
  );
}
