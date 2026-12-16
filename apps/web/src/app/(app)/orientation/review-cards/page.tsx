'use client';

import {
  type AvailabilityPresetView,
  type ClassRow,
  formatClassCodeAr,
  type ReviewCardImpactView,
  type ReviewCardReadinessView,
  type ReviewCardSettings,
  ReviewCardStatus,
  type ReviewCardSummaryView,
  type ReviewCardView,
  type StudentRow,
  Term,
} from '@oriachad/shared';
import {
  ArrowRight,
  CalendarClock,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Printer,
  Settings,
  Sparkles,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { BatchGenerateDialog } from '@/components/review-cards/BatchGenerateDialog';
import { ImpactTab } from '@/components/review-cards/ImpactTab';
import { ReviewCardsKpis } from '@/components/review-cards/ReviewCardsKpis';
import { ReviewCardsListSection } from '@/components/review-cards/ReviewCardsListSection';
import { SettingsDialog } from '@/components/review-cards/SettingsDialog';
import { SingleGenerateDialog } from '@/components/review-cards/SingleGenerateDialog';
import { WeeklyTimetable } from '@/components/review-cards/WeeklyTimetable';
import { classesService } from '@/services/classes.service';
import { reviewCardsService } from '@/services/review-cards.service';
import { studentsService } from '@/services/students.service';

function openPdfBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function ReviewCardsWorkspace() {
  const searchParams = useSearchParams();
  const studentIdsParam = searchParams.get('studentIds');
  const studentIdParam = searchParams.get('studentId');

  const preselectedIds = studentIdsParam
    ? studentIdsParam
        .split(',')
        .map(Number)
        .filter((n) => Number.isFinite(n) && n > 0)
    : undefined;

  const [tab, setTab] = useState<'cards' | 'impact'>('cards');
  const [targetTerm, setTargetTerm] = useState<Term>(Term.T2);
  const referenceTerm = targetTerm === Term.T3 ? Term.T2 : Term.T1;

  const [readiness, setReadiness] = useState<ReviewCardReadinessView | null>(null);
  const [settings, setSettings] = useState<ReviewCardSettings | null>(null);
  const [presets, setPresets] = useState<AvailabilityPresetView[]>([]);
  const [cards, setCards] = useState<ReviewCardSummaryView[]>([]);
  const [selectedCard, setSelectedCard] = useState<ReviewCardView | null>(null);
  const [impact, setImpact] = useState<ReviewCardImpactView | null>(null);

  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [cardSearch, setCardSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'FINALIZED'>('ALL');
  const [classFilter, setClassFilter] = useState('');

  const [singleOpen, setSingleOpen] = useState(Boolean(studentIdParam));
  const [batchOpen, setBatchOpen] = useState(
    Boolean(preselectedIds && preselectedIds.length > 0),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [approvingAll, setApprovingAll] = useState(false);
  const [printingTerm, setPrintingTerm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [r, s, p, list, clsList, stuPage, imp] = await Promise.all([
        reviewCardsService.getReadiness(targetTerm, referenceTerm),
        reviewCardsService.getSettings(),
        reviewCardsService.listPresets(),
        reviewCardsService.listCards({ targetTerm }),
        classesService.list(),
        studentsService.list({ limit: 100 }),
        reviewCardsService.getImpact(targetTerm),
      ]);
      setReadiness(r);
      setSettings(s);
      setPresets(p);
      setCards(list);
      setClasses(clsList);
      setStudents(stuPage.items);
      setImpact(imp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات بطاقات المراجعة');
    } finally {
      setLoading(false);
    }
  }, [targetTerm, referenceTerm]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const availableCardClasses = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of cards) {
      map.set(c.classId, c.classNameAr);
    }
    return [...map.entries()].map(([id, code]) => ({ id, code }));
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return cards.filter((c) => {
      if (statusFilter === 'DRAFT' && c.status !== ReviewCardStatus.DRAFT) return false;
      if (statusFilter === 'FINALIZED' && c.status === ReviewCardStatus.DRAFT) return false;
      if (classFilter && String(c.classId) !== classFilter) return false;
      if (!q) return true;
      const clsLabel = formatClassCodeAr(c.classNameAr).toLowerCase();
      return (
        c.studentNameAr.toLowerCase().includes(q) ||
        c.classNameAr.toLowerCase().includes(q) ||
        clsLabel.includes(q)
      );
    });
  }, [cards, cardSearch, statusFilter, classFilter]);

  const draftCount = useMemo(
    () => cards.filter((c) => c.status === ReviewCardStatus.DRAFT).length,
    [cards],
  );

  async function handleSelectCard(id: number) {
    setError(null);
    try {
      const detail = await reviewCardsService.getCard(id);
      setSelectedCard(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل تفاصيل البطاقة');
    }
  }

  async function handleApproveAll() {
    setError(null);
    setNotice(null);
    setApprovingAll(true);
    try {
      const res = await reviewCardsService.approveAll(targetTerm);
      await loadAll();
      setNotice(`تم اعتماد ${res.updatedCount} بطاقة بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر اعتماد البطاقات');
    } finally {
      setApprovingAll(false);
    }
  }

  async function handlePrintAllPdf() {
    setError(null);
    setPrintingTerm(true);
    try {
      const blob = await reviewCardsService.downloadTermPdf(targetTerm);
      openPdfBlob(blob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تجهيز ملف PDF للدفعة');
    } finally {
      setPrintingTerm(false);
    }
  }

  // Screen 2: Full-Width Student Detail View
  if (selectedCard) {
    const navList = filteredCards.length > 0 ? filteredCards : cards;
    const currentIdx = navList.findIndex((c) => c.id === selectedCard.id);
    const prevCard = currentIdx > 0 ? navList[currentIdx - 1] : undefined;
    const nextCard =
      currentIdx >= 0 && currentIdx < navList.length - 1 ? navList[currentIdx + 1] : undefined;

    return (
      <div className="w-full space-y-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-slate-500">
              المتابعة والإرشاد / بطاقات المراجعة الجماعية /{' '}
              <span className="font-semibold text-slate-800">{selectedCard.studentNameAr}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCard(null)}
              className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 hover:text-primary"
            >
              <ArrowRight className="size-4" />
              <span>العودة إلى قائمة البطاقات الجماعية</span>
            </button>
          </div>

          {navList.length > 0 && currentIdx >= 0 && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-xs font-medium shadow-xs">
              <button
                type="button"
                disabled={!prevCard}
                onClick={() => prevCard && void handleSelectCard(prevCard.id)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronRight className="size-3.5" />
                <span>السابق</span>
              </button>
              <span className="px-2 font-semibold tabular-nums text-slate-500">
                {currentIdx + 1} / {navList.length}
              </span>
              <button
                type="button"
                disabled={!nextCard}
                onClick={() => nextCard && void handleSelectCard(nextCard.id)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <span>التالي</span>
                <ChevronLeft className="size-3.5" />
              </button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            {error}
          </div>
        )}

        <WeeklyTimetable
          card={selectedCard}
          onPrintPdf={async () => {
            try {
              const blob = await reviewCardsService.downloadCardPdf(selectedCard.id);
              openPdfBlob(blob);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'تعذر طباعة البطاقة');
            }
          }}
          onSaveSlots={async (slots) => {
            setError(null);
            try {
              const updated = await reviewCardsService.updateSlots(selectedCard.id, {
                slots,
              });
              setSelectedCard(updated);
              await loadAll();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'تعذر حفظ تعديلات الجدول');
              throw err;
            }
          }}
          onStatusChange={async (status) => {
            setError(null);
            try {
              const updated = await reviewCardsService.updateStatus(selectedCard.id, status);
              setSelectedCard(updated);
              await loadAll();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'تعذر تحديث حالة البطاقة');
            }
          }}
        />
      </div>
    );
  }

  // Screen 1: Master List & KPI Dashboard View
  return (
    <div className="w-full space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-white text-slate-700 shadow-xs">
            <CalendarClock className="size-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">
              المتابعة والإرشاد / <span className="font-medium text-slate-700">بطاقات المراجعة الجماعية</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">بطاقات المراجعة الجماعية</h1>
            <p className="text-xs text-slate-500">
              التوليد الجماعي، متابعة الاعتماد، وإدارة بطاقات التلاميذ قبل الامتحانات
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="الفصل المستهدف"
            value={targetTerm}
            onChange={(e) => setTargetTerm(e.target.value as Term)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs"
          >
            <option value={Term.T1}>امتحانات الفصل الأول</option>
            <option value={Term.T2}>امتحانات الفصل الثاني</option>
            <option value={Term.T3}>امتحانات الفصل الثالث</option>
          </select>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <Settings className="size-3.5" />
            الإعدادات
          </button>

          <button
            type="button"
            disabled={cards.length === 0 || printingTerm}
            onClick={() => void handlePrintAllPdf()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-45"
          >
            <Printer className="size-3.5" />
            {printingTerm ? 'جارٍ التجهيز...' : 'طباعة الدفعة PDF'}
          </button>

          <button
            type="button"
            onClick={() => setBatchOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#0F172A]"
          >
            <Sparkles className="size-3.5" />
            توليد جماعي
          </button>
        </div>
      </header>

      <ReviewCardsKpis
        readiness={readiness}
        cards={cards}
        statusFilter={statusFilter}
        onToggleApprovedFilter={() =>
          setStatusFilter((prev) => (prev === 'FINALIZED' ? 'ALL' : 'FINALIZED'))
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:underline"
          >
            إخفاء
          </button>
        </div>
      )}

      {/* Tabs + bulk actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTab('cards')}
            className={`inline-flex items-center gap-2 border-b-2 pb-1.5 text-xs font-bold transition ${
              tab === 'cards'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutGrid className="size-3.5" />
            <span>قائمة البطاقات المولدة</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
              {cards.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('impact')}
            className={`inline-flex items-center gap-2 border-b-2 pb-1.5 text-xs font-bold transition ${
              tab === 'impact'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <TrendingUp className="size-3.5" />
            <span>قياس الأثر</span>
            {impact && impact.meanAverageDelta !== null && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                {impact.meanAverageDelta >= 0
                  ? `+${impact.meanAverageDelta}`
                  : impact.meanAverageDelta}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={draftCount === 0 || approvingAll}
            onClick={() => void handleApproveAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100/70 disabled:opacity-45"
          >
            <CheckCheck className="size-3.5" />
            {approvingAll ? 'جارٍ الاعتماد...' : 'اعتماد الكل'}
          </button>

          <button
            type="button"
            onClick={() => setSingleOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <UserPlus className="size-3.5" />
            توليد لتلميذ محدد
          </button>
        </div>
      </div>

      {tab === 'impact' ? (
        <ImpactTab impact={impact} />
      ) : loading ? (
        <div className="space-y-3 rounded-2xl border bg-white p-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <ReviewCardsListSection
          totalCount={cards.length}
          filteredCards={filteredCards}
          search={cardSearch}
          onSearchChange={setCardSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          classFilter={classFilter}
          onClassFilterChange={setClassFilter}
          availableClasses={availableCardClasses}
          onOpenCard={(id) => void handleSelectCard(id)}
        />
      )}

      <SingleGenerateDialog
        open={singleOpen}
        onClose={() => setSingleOpen(false)}
        students={students}
        presets={presets}
        initialStudentId={studentIdParam ?? undefined}
        referenceTerm={referenceTerm}
        targetTerm={targetTerm}
        onGenerated={async (created) => {
          await loadAll();
          setSelectedCard(created);
        }}
      />

      <BatchGenerateDialog
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        classes={classes}
        presets={presets}
        initialStudentIds={preselectedIds}
        referenceTerm={referenceTerm}
        targetTerm={targetTerm}
        onPresetSaved={loadAll}
        onGenerated={async (res) => {
          await loadAll();
          setNotice(
            `تم توليد ${res.generatedCount} بطاقة بنجاح${
              res.skippedFinalizedCount > 0 ? ` · تم تخطي ${res.skippedFinalizedCount} معتمدة` : ''
            }${res.skippedNoGradesCount > 0 ? ` · ${res.skippedNoGradesCount} بدون علامات` : ''}`,
          );
        }}
      />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaved={(next) => {
          setSettings(next);
          void loadAll();
        }}
      />
    </div>
  );
}

export default function ReviewCardsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">جارٍ التحميل...</div>}>
      <ReviewCardsWorkspace />
    </Suspense>
  );
}
