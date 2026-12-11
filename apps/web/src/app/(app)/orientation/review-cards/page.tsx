'use client';

import {
  type AvailabilitySlot,
  type ClassRow,
  type ReviewCardImpactView,
  type ReviewCardReadinessView,
  type ReviewCardSettings,
  type ReviewCardSummaryView,
  type ReviewCardView,
  type StudentRow,
  Term,
} from '@oriachad/shared';
import { CalendarClock, Layers, Plus, Printer, Settings, TrendingUp } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { BatchGenerateDialog } from '@/components/review-cards/BatchGenerateDialog';
import { ImpactTab } from '@/components/review-cards/ImpactTab';
import { ReadinessBanner } from '@/components/review-cards/ReadinessBanner';
import { SettingsDialog } from '@/components/review-cards/SettingsDialog';
import { WeeklyTimetable } from '@/components/review-cards/WeeklyTimetable';
import { classesService } from '@/services/classes.service';
import { reviewCardsService } from '@/services/review-cards.service';
import { studentsService } from '@/services/students.service';

const DEFAULT_SINGLE_SLOTS: AvailabilitySlot[] = [
  { dayOfWeek: 0, startTime: '17:00', endTime: '19:00' },
  { dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
  { dayOfWeek: 5, startTime: '09:00', endTime: '12:00' },
];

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
  const [cards, setCards] = useState<ReviewCardSummaryView[]>([]);
  const [selectedCard, setSelectedCard] = useState<ReviewCardView | null>(null);
  const [impact, setImpact] = useState<ReviewCardImpactView | null>(null);

  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [pickedStudentId, setPickedStudentId] = useState<string>(studentIdParam ?? '');

  const [batchOpen, setBatchOpen] = useState(
    Boolean(preselectedIds && preselectedIds.length > 0),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastBatchId, setLastBatchId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const loadAll = useCallback(async () => {
    const [r, s, list, clsList, stuPage] = await Promise.all([
      reviewCardsService.getReadiness(targetTerm, referenceTerm),
      reviewCardsService.getSettings(),
      reviewCardsService.listCards({ targetTerm }),
      classesService.list(),
      studentsService.list({ limit: 200 }),
    ]);
    setReadiness(r);
    setSettings(s);
    setCards(list);
    setClasses(clsList);
    setStudents(stuPage.items);
  }, [targetTerm, referenceTerm]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (tab === 'impact') {
      void reviewCardsService.getImpact(targetTerm).then(setImpact);
    }
  }, [tab, targetTerm]);

  async function handleSelectCard(id: number) {
    const detail = await reviewCardsService.getCard(id);
    setSelectedCard(detail);
  }

  async function handleGenerateSingle() {
    if (!pickedStudentId) return;
    setError(null);
    setGenerating(true);
    try {
      const created = await reviewCardsService.generateSingle({
        studentId: Number(pickedStudentId),
        referenceTerm,
        targetTerm,
        availabilitySlots: DEFAULT_SINGLE_SLOTS,
      });
      setSelectedCard(created);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر توليد البطاقة');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarClock className="size-6 text-primary" />
          <div>
            <h1 className="text-xl font-bold">بطاقات المراجعة</h1>
            <p className="text-xs text-muted-foreground">
              توزيع زمني ذكي وجدول مراجعة أسبوعي حسب الضعف والمعامل قبل الامتحانات
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="الفصل المستهدف"
            value={targetTerm}
            onChange={(e) => setTargetTerm(e.target.value as Term)}
            className="rounded-md border bg-background px-3 py-1.5 text-xs"
          >
            <option value={Term.T1}>امتحانات الفصل الأول</option>
            <option value={Term.T2}>امتحانات الفصل الثاني</option>
            <option value={Term.T3}>امتحانات الفصل الثالث</option>
          </select>

          <button
            type="button"
            onClick={() => setBatchOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
          >
            <Layers className="size-3.5" />
            توليد جماعي
          </button>

          {lastBatchId !== null && (
            <a
              href={reviewCardsService.batchPdfUrl(lastBatchId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              <Printer className="size-3.5" />
              طباعة الدفعة PDF
            </a>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs hover:bg-muted"
          >
            <Settings className="size-3.5" />
            الإعدادات
          </button>
        </div>
      </header>

      <ReadinessBanner readiness={readiness} />

      <div className="flex items-center gap-2 border-b pb-2">
        <button
          type="button"
          onClick={() => setTab('cards')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium ${
            tab === 'cards' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'
          }`}
        >
          البطاقات والجدول الأسبوعي ({cards.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('impact')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
            tab === 'impact' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'
          }`}
        >
          <TrendingUp className="size-3.5" />
          قياس الأثر
        </button>
      </div>

      {tab === 'impact' ? (
        <ImpactTab impact={impact} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
            <label className="min-w-[220px] flex-1 space-y-1 text-xs">
              <span className="font-medium">توليد بطاقة لتلميذ محدد</span>
              <select
                value={pickedStudentId}
                onChange={(e) => setPickedStudentId(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                <option value="">اختر تلميذاً...</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.classCode ?? ''})
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!pickedStudentId || generating}
              onClick={handleGenerateSingle}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              <Plus className="size-3.5" />
              {generating ? 'جارٍ التوليد...' : 'توليد بطاقة'}
            </button>
            {error && <p className="w-full text-xs text-destructive">{error}</p>}
          </div>

          <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
            <div className="space-y-2 rounded-lg border bg-card p-3">
              <h2 className="text-sm font-semibold">البطاقات المولدة</h2>
              {cards.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  لم يتم توليد أي بطاقة مراجعة لهذا الفصل بعد.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {cards.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => void handleSelectCard(c.id)}
                        className={`w-full rounded-md border p-2.5 text-right text-xs transition ${
                          selectedCard?.id === c.id
                            ? 'border-primary bg-secondary/60'
                            : 'bg-background hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex items-center justify-between font-medium">
                          <span>{c.studentNameAr}</span>
                          <span>{c.totalWeeklyMinutes} د</span>
                        </div>
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          {c.classNameAr} · {c.status}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              {selectedCard ? (
                <WeeklyTimetable
                  card={selectedCard}
                  pdfHref={reviewCardsService.cardPdfUrl(selectedCard.id)}
                  onSaveSlots={async (slots) => {
                    const updated = await reviewCardsService.updateSlots(selectedCard.id, {
                      slots,
                    });
                    setSelectedCard(updated);
                  }}
                  onStatusChange={async (status) => {
                    const updated = await reviewCardsService.updateStatus(
                      selectedCard.id,
                      status,
                    );
                    setSelectedCard(updated);
                    await loadAll();
                  }}
                />
              ) : (
                <div className="flex min-h-[240px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                  اختر بطاقة من القائمة لعرض الجدول الأسبوعي وتعديله
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <BatchGenerateDialog
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        classes={classes}
        initialStudentIds={preselectedIds}
        referenceTerm={referenceTerm}
        targetTerm={targetTerm}
        onGenerated={async (res) => {
          setLastBatchId(res.batchId);
          await loadAll();
          if (res.cardIds[0]) {
            await handleSelectCard(res.cardIds[0]);
          }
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
