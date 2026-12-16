'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  FileSpreadsheet,
  GitFork,
  Play,
  PlusSquare,
  Printer,
  RefreshCw,
  Save,
  School,
  Sliders,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  calculateOrganization,
  formatLevelAr,
  ORGANIZATION_READINESS_AR,
  ORGANIZATION_READY_AR,
  type OrganizationResult,
  type OrganizationRowResult,
  type OrganizationSettingsBody,
  type OrganizationStation,
  STATION_AR,
  STATION_SHORT_AR,
} from '@oriachad/shared';
import { AnalysisReadinessBanner } from '@/components/analyses/AnalysisReadinessBanner';
import { AnalysisTabs, type AnalysisTabItem } from '@/components/analyses/AnalysisTabs';
import { DiagnosesPanel } from '@/components/analyses/DiagnosesPanel';
import { SegmentedSwitch } from '@/components/analyses/SegmentedSwitch';
import { SnapshotHistoryModalButton } from '@/components/analyses/SnapshotHistoryModalButton';
import { ListPage } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { studioUrl } from '@/lib/studio-url';
import { useUrlParam } from '@/lib/use-url-param';
import { cn } from '@/lib/utils';
import { ClassesTab } from './components/ClassesTab';
import { FlowsTab } from './components/FlowsTab';
import { NewGroupsTab } from './components/NewGroupsTab';
import { OrganizationSettingsCard } from './components/OrganizationSettingsCard';
import { OrganizationTable } from './components/OrganizationTable';
import { OverviewCard } from './components/OverviewCard';
import { RowWhyPanel } from './components/RowWhyPanel';
import { StationComparisonCard } from './components/StationComparisonCard';
import { StudentsTab } from './components/StudentsTab';
import { SummaryTiles } from './components/SummaryTiles';
import { useEducationalOrganization } from './use-educational-organization';

const STATION_OPTIONS: ReadonlyArray<{ key: OrganizationStation; label: string }> = [
  { key: 'T1', label: STATION_AR.T1 },
  { key: 'T1T2', label: STATION_AR.T1T2 },
];

const toStation = (v: string): OrganizationStation => (v === 'T1T2' ? 'T1T2' : 'T1');
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('ar-DZ', { dateStyle: 'medium', timeStyle: 'short' });

function filterResultByLevel(
  raw: OrganizationResult | null,
  levelFilter: string,
): OrganizationResult | null {
  if (!raw || levelFilter === 'ALL') return raw;
  const rows = raw.rows.filter((r) => r.row.levelCode === levelFilter);
  const rowKeys = new Set(rows.map((r) => r.row.key));
  const classes = raw.classes.filter((c) => rowKeys.has(c.rowKey));
  const classIds = new Set(classes.map((c) => c.classId));
  const students = raw.students.filter((s) => classIds.has(s.classId));
  const levelEntry = raw.levels.find((l) => l.levelCode === levelFilter);

  return {
    ...raw,
    rows,
    levels: levelEntry ? [levelEntry] : [],
    classes,
    students,
    establishment: levelEntry
      ? {
          counts: levelEntry.counts,
          groupsNeeded: levelEntry.groups.groupsNeeded,
          approvedGroups: levelEntry.groups.approvedGroups,
          proposedNew: levelEntry.groups.proposedNew,
          keptNew: levelEntry.groups.keptNew,
          rooms: raw.establishment.rooms,
          roomShortfall: raw.establishment.roomShortfall,
        }
      : raw.establishment,
  };
}

type TabKey = 'organization' | 'new-groups' | 'classes' | 'students' | 'flows' | 'diagnoses';

function EducationalOrganizationContent() {
  const [stationParam, setStation] = useUrlParam('station', 'T1');
  const [tabParam, setTab] = useUrlParam('tab', 'organization');
  const [settingsParam] = useUrlParam('settings', '');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<number | null>(null);
  const [whatIf, setWhatIf] = useState(false);
  const [whatIfSettings, setWhatIfSettings] = useState<OrganizationSettingsBody | null>(null);
  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const station = toStation(stationParam);

  const {
    data,
    loading,
    running,
    error,
    busy,
    message,
    dismissMessage,
    analyze,
    save,
    saveSettings,
    putOverride,
    deleteOverride,
    acceptGroup,
    planInterview,
    createFollowUp,
    exportExcel,
  } = useEducationalOrganization(station);

  const whatIfResult = useMemo(() => {
    if (!whatIf || !whatIfSettings || !data?.input) return null;
    return calculateOrganization({ ...data.input, settings: whatIfSettings });
  }, [whatIf, whatIfSettings, data?.input]);

  const rawResult = whatIfResult ?? data?.result ?? null;
  const result = useMemo(() => filterResultByLevel(rawResult, levelFilter), [rawResult, levelFilter]);

  const historyOnly =
    data?.readiness.some((r) => r.code === 'PAST_YEAR_HISTORY_ONLY') ?? false;
  const blocked =
    !data || data.readiness.some((r) => r.level === 'BLOCKING') || historyOnly;
  const hasShortfall = (rawResult?.establishment.keptNew ?? 0) > 0;
  const hasSettingsGap =
    data?.readiness.some((r) =>
      r.code === 'RULES_INCOMPLETE' || r.code === 'FLOWS_NOT_100' || r.code === 'FLOW_TO_CLOSED_ROW',
    ) ?? false;

  const isSecondary = (data?.rows ?? []).some((r) => r.streamCode !== null);
  const diagnosedCount = result
    ? new Set(result.byDiagnosis.flatMap((d) => d.students.map((s) => s.studentId))).size
    : 0;
  const shortfallCount = result
    ? result.rows.filter((r) => r.groups.proposedNew > 0).length
    : 0;

  const tabs: ReadonlyArray<AnalysisTabItem<TabKey>> = [
    { key: 'organization', label: 'التنظيم', count: result?.rows.length, icon: <Building2 className="size-3.5" aria-hidden="true" /> },
    { key: 'new-groups', label: 'الأفواج الجديدة', count: shortfallCount, icon: <PlusSquare className="size-3.5" aria-hidden="true" /> },
    { key: 'classes', label: 'الأقسام', count: result?.classes.length, icon: <School className="size-3.5" aria-hidden="true" /> },
    { key: 'students', label: 'التلاميذ', count: result?.students.length, icon: <Users className="size-3.5" aria-hidden="true" /> },
    ...(isSecondary
      ? [{ key: 'flows' as const, label: 'التدفقات', count: result?.flows.length, icon: <GitFork className="size-3.5" aria-hidden="true" /> }]
      : []),
    { key: 'diagnoses', label: 'التشخيصات', count: diagnosedCount, icon: <Stethoscope className="size-3.5" aria-hidden="true" /> },
  ];
  const tab = tabs.find((t) => t.key === tabParam)?.key ?? 'organization';

  const selectedRow: OrganizationRowResult | null = useMemo(
    () => result?.rows.find((r) => r.row.key === selectedRowKey) ?? null,
    [result, selectedRowKey],
  );

  const handleStationChange = (next: OrganizationStation) => {
    setLevelFilter('ALL');
    setClassFilter(null);
    setSelectedRowKey(null);
    setStation(next);
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'التحليلات', href: '/analyses' }, { label: 'التنظيم التربوي' }]}
        title="التنظيم التربوي"
        subtitle="تقدير تعداد السنة القادمة وعدد الأفواج لكل مستوى وشعبة، مع سبب كل رقم."
        actions={
          <>
            {data && data.history.length > 0 && (
              <SnapshotHistoryModalButton
                history={data.history}
                subtitle="اللقطات التاريخية المحفوظة للتنظيم التربوي"
                headers={['تاريخ الحفظ', 'التعداد المتوقع', 'الأفواج اللازمة', 'أفواج جديدة', 'التشخيصات']}
                renderRow={(item) => (
                  <>
                    <td className="py-2 pe-3 font-medium text-slate-800">{fmtDateTime(item.savedAt)}</td>
                    <td className="py-2 pe-3 tabular-nums">{item.headcount}</td>
                    <td className="py-2 pe-3 tabular-nums">{item.groupsNeeded}</td>
                    <td className="py-2 pe-3 font-semibold tabular-nums">{item.proposedNew}</td>
                    <td className="py-2 tabular-nums">{item.findingsCount}</td>
                  </>
                )}
              />
            )}
            <Button
              variant="outline"
              onClick={exportExcel}
              disabled={!result || busy}
              className="h-9 gap-1.5 rounded-xl text-xs"
            >
              <FileSpreadsheet className="size-3.5" aria-hidden="true" />
              <span>تصدير Excel</span>
            </Button>
            {data?.saved && (
              <Link
                href={studioUrl(
                  'organization-minutes',
                  `/analyses/educational-organization/minutes/data?station=${station}`,
                  `محضر التنظيم التربوي (${STATION_SHORT_AR[station]})`,
                  `/analyses/educational-organization?station=${station}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                <span>طباعة التقرير الرسمي</span>
              </Link>
            )}
            {data?.saved && hasShortfall && (
              <Link
                href={studioUrl(
                  'organization-group-request',
                  `/analyses/educational-organization/group-request/data?station=${station}`,
                  `طلب فتح أفواج جديدة (${STATION_SHORT_AR[station]})`,
                  `/analyses/educational-organization?station=${station}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <PlusSquare className="size-3.5" aria-hidden="true" />
                <span>طلب فتح أفواج جديدة</span>
              </Link>
            )}
            <Button
              onClick={save}
              disabled={!result || busy || historyOnly}
              className="h-9 gap-2 rounded-xl bg-[#1E293B] text-white hover:bg-[#0F172A] text-xs"
            >
              <Save className="size-4" aria-hidden="true" />
              <span>حفظ النتيجة</span>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedSwitch
            value={station}
            options={STATION_OPTIONS}
            onChange={handleStationChange}
            ariaLabel="اختيار المحطة"
          />
          {rawResult && rawResult.levels.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">المستوى:</span>
              <select
                aria-label="تصفية حسب المستوى"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">
                  كل المستويات ({rawResult.establishment.counts.registered} تلميذ)
                </option>
                {rawResult.levels.map((l) => (
                  <option key={l.levelCode} value={l.levelCode}>
                    {formatLevelAr(l.levelCode)} ({l.counts.registered} تلميذ)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {levelFilter !== 'ALL' && (
            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
              نطاق العرض: {formatLevelAr(levelFilter)}
            </span>
          )}
          {!historyOnly && data?.input && (
            <Button
              type="button"
              variant={whatIf ? 'default' : 'outline'}
              onClick={() => {
                setWhatIf((prev) => !prev);
                if (!whatIfSettings && data?.settings.body) {
                  setWhatIfSettings(data.settings.body);
                }
              }}
              className="h-9 gap-1.5 rounded-xl text-xs"
            >
              <Sliders className="size-3.5" aria-hidden="true" />
              <span>ماذا لو</span>
            </Button>
          )}
          <Button
            type="button"
            onClick={() => void analyze()}
            disabled={loading || running || busy || blocked}
            variant={result ? 'outline' : 'default'}
            className={cn(
              'h-9 gap-1.5 rounded-xl text-xs',
              result && 'border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-800',
            )}
          >
            {result ? (
              <RefreshCw className={cn('size-3.5', running && 'animate-spin')} aria-hidden="true" />
            ) : (
              <Play className="size-3.5" aria-hidden="true" />
            )}
            <span>{running ? 'جاري التحليل…' : result ? 'إعادة التحليل' : 'تنفيذ التحليل'}</span>
          </Button>
        </div>
      </div>

      <ListPage.Alert message={message} onDismiss={dismissMessage} />

      {loading ? (
        <div aria-busy="true" className="space-y-3">
          <span className="sr-only">جاري تحميل التنظيم التربوي…</span>
          {[0, 1, 2].map((i) => (
            <div key={i} aria-hidden="true" className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </p>
      ) : data ? (
        <div className="space-y-4">
          {data.saved?.stale && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              تغيّرت المعطيات بعد آخر حفظ — احفظ النتيجة من جديد
            </p>
          )}
          <AnalysisReadinessBanner
            items={data.readiness}
            problemAr={ORGANIZATION_READINESS_AR}
            okAr={ORGANIZATION_READY_AR}
          />
          <OrganizationSettingsCard
            settings={data.settings}
            rows={data.rows}
            defaults={data.defaults}
            schoolType={isSecondary ? 'SECONDARY' : 'MIDDLE'}
            readOnly={historyOnly}
            defaultOpen={hasSettingsGap || Boolean(settingsParam)}
            initialSection={
              settingsParam === 'rules' ||
              settingsParam === 'flows' ||
              settingsParam === 'feeders' ||
              settingsParam === 'groups' ||
              settingsParam === 'movements'
                ? settingsParam
                : 'general'
            }
            onSave={saveSettings}
            onDraftChange={whatIf ? setWhatIfSettings : undefined}
          />
          {running ? (
            <div aria-busy="true" className="space-y-3">
              <span className="sr-only">جاري تنفيذ التحليل…</span>
              {[0, 1, 2].map((i) => (
                <div key={i} aria-hidden="true" className="h-16 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : result ? (
            <>
              <SummaryTiles result={result} />
              <OverviewCard result={result} />
              {station === 'T1T2' && data.stationComparison && (
                <StationComparisonCard comparison={data.stationComparison} />
              )}
              <AnalysisTabs tabs={tabs} value={tab} onChange={setTab} ariaLabel="تفاصيل التنظيم التربوي">
                {tab === 'organization' && (
                  <div className="space-y-4">
                    <OrganizationTable
                      result={result}
                      previous={whatIf ? (data.result ?? undefined) : undefined}
                      onOpenRow={(r) => setSelectedRowKey(r.row.key)}
                    />
                    {selectedRow && (
                      <RowWhyPanel
                        station={station}
                        row={selectedRow}
                        readOnly={historyOnly}
                        onClose={() => setSelectedRowKey(null)}
                        onPutOverride={putOverride}
                      />
                    )}
                  </div>
                )}
                {tab === 'new-groups' && (
                  <NewGroupsTab
                    station={station}
                    result={result}
                    readOnly={historyOnly}
                    onDecide={putOverride}
                    onAccept={(rowKey) =>
                      deleteOverride({ station, kind: 'GROUP_REQUEST', rowKey }).then(() => undefined)
                    }
                  />
                )}
                {tab === 'classes' && (
                  <ClassesTab
                    result={result}
                    onSelectClass={(classId) => {
                      setClassFilter(classId);
                      setTab('students');
                    }}
                  />
                )}
                {tab === 'students' && (
                  <StudentsTab
                    station={station}
                    result={result}
                    classFilter={classFilter}
                    readOnly={historyOnly}
                    onClearClassFilter={() => setClassFilter(null)}
                    onPutOverride={putOverride}
                  />
                )}
                {tab === 'flows' && isSecondary && <FlowsTab result={result} />}
                {tab === 'diagnoses' && (
                  <DiagnosesPanel
                    result={result}
                    canAct={Boolean(data.saved) && !historyOnly}
                    busy={busy}
                    handledLinks={data.handledLinks}
                    createdGroups={data.createdGroups}
                    onAcceptGroup={acceptGroup}
                    onPlanInterview={planInterview}
                    onCreateFollowUp={createFollowUp}
                  />
                )}
              </AnalysisTabs>
            </>
          ) : !blocked ? (
            <ListPage.Card className="p-8 text-center">
              <div className="mx-auto flex max-w-md flex-col items-center gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  البيانات جاهزة لدراسة التنظيم التربوي ({STATION_AR[station]})
                </h2>
                <p className="text-sm text-slate-600">
                  اضغط على «تنفيذ التحليل» لعرض تعداد السنة القادمة والأفواج.
                </p>
                <Button
                  type="button"
                  onClick={() => void analyze()}
                  disabled={loading || running || busy}
                  className="mt-1 h-9 gap-2 text-xs"
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  <span>بدء التحليل</span>
                </Button>
              </div>
            </ListPage.Card>
          ) : null}
        </div>
      ) : null}
    </ListPage>
  );
}

export default function EducationalOrganizationPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-sm text-slate-500">جاري تحميل التنظيم التربوي…</div>
      }
    >
      <EducationalOrganizationContent />
    </Suspense>
  );
}
