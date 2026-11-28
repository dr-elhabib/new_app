import { TimeType, type TcCategoryDto, type TechnicalCardDetail } from '@oriachad/shared';
import { Calendar, CheckCircle2, Clock, Eye } from 'lucide-react';
import { ALGERIAN_MONTHS, TIME_TYPE_CONFIG, type AdviserCardDraft } from './useAdviserCardForm';

interface AdviserCardPreviewSidebarProps {
  card: TechnicalCardDetail;
  draft: AdviserCardDraft;
  isOwner: boolean;
  originBadge: { label: string; className: string };
  selectedCategoryObj?: TcCategoryDto;
}

/** Sticky preview & readiness sidebar for the adviser technical card editor. */
export function AdviserCardPreviewSidebar({
  card,
  draft,
  isOwner,
  originBadge,
  selectedCategoryObj,
}: AdviserCardPreviewSidebarProps) {
  const timeConf = TIME_TYPE_CONFIG[draft.timeType] ?? {
    label: draft.timeType,
    cls: 'bg-muted text-muted-foreground border-border',
  };

  const audienceCount = isOwner ? draft.audienceIds.length : (card.audiences?.length ?? 0);
  const objectiveCount = isOwner ? draft.objectiveIds.length : (card.objectives?.length ?? 0);

  const readinessChecks = [
    { label: 'تسمية البطاقة', done: Boolean(draft.titleAr.trim()) },
    { label: 'ضبط طبيعة التوقيت', done: Boolean(draft.timeType) },
    { label: 'إدراج خطوة تنفيذية واحدة على الأقل', done: draft.steps.length > 0 },
    { label: 'تحديد الفئات أو الأهداف', done: audienceCount > 0 || objectiveCount > 0 },
  ];
  const readinessPct = Math.round(
    (readinessChecks.filter((c) => c.done).length / readinessChecks.length) * 100,
  );

  return (
    <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-4 order-last">
      {/* Live Preview */}
      <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border/60 pb-3">
          <div className="flex items-center gap-1.5 font-bold text-foreground">
            <Eye className="size-4 text-primary" aria-hidden="true" />
            <span>معاينة البطاقة التقنية</span>
          </div>
          {card.sourceVersion !== null && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 font-bold text-[11px]">
              إصدار v{card.sourceVersion}
            </span>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-md bg-primary/10 text-primary font-bold text-xs">
              {selectedCategoryObj?.nameAr
                ? `${selectedCategoryObj.nameAr} (${selectedCategoryObj.code})`
                : draft.category || 'بطاقة تقنية'}
            </span>
            <span className="font-mono text-xs font-bold px-2 py-1 rounded-md bg-muted border border-border text-foreground">
              #{card.id}
            </span>
          </div>

          <h3 className="text-base font-bold text-foreground line-clamp-2">
            {draft.titleAr || 'عنوان البطاقة'}
          </h3>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className={`px-2.5 py-0.5 rounded-md font-medium ${originBadge.className}`}>
              {originBadge.label}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md border font-semibold inline-flex items-center gap-1 ${timeConf.cls}`}
            >
              <Clock className="size-3" aria-hidden="true" />
              {timeConf.label}
            </span>
            {draft.timeType !== TimeType.PERMANENT && (draft.runMonth || draft.runWeek) && (
              <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                {draft.runMonth
                  ? ALGERIAN_MONTHS.find((m) => m.value === draft.runMonth)?.label.split(' ')[0]
                  : ''}
                {draft.runWeek ? ` · الأسبوع ${draft.runWeek}` : ''}
              </span>
            )}
          </div>

          {(draft.plannedStart || draft.plannedEnd) && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/30 rounded-lg px-2.5 py-1.5 border border-border/60">
              <Calendar className="size-3.5 text-primary shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {draft.plannedStart || '—'} ← {draft.plannedEnd || '—'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/60 text-center">
            <div className="rounded-xl bg-muted/30 p-2">
              <div className="text-sm font-black text-foreground tabular-nums">
                {draft.steps.length}
              </div>
              <div className="text-[11px] text-muted-foreground">الخطوات</div>
            </div>
            <div className="rounded-xl bg-muted/30 p-2">
              <div className="text-sm font-black text-foreground tabular-nums">{audienceCount}</div>
              <div className="text-[11px] text-muted-foreground">الفئات</div>
            </div>
            <div className="rounded-xl bg-muted/30 p-2">
              <div className="text-sm font-black text-foreground tabular-nums">{objectiveCount}</div>
              <div className="text-[11px] text-muted-foreground">الأهداف</div>
            </div>
          </div>
        </div>
      </div>

      {/* Readiness Checklist */}
      <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-foreground">جاهزية البطاقة</span>
          <span className="font-bold text-primary tabular-nums">{readinessPct}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${readinessPct}%` }}
          />
        </div>
        <ul className="space-y-2 pt-1">
          {readinessChecks.map((item) => (
            <li key={item.label} className="flex items-center gap-2 text-xs">
              <CheckCircle2
                className={`size-4 shrink-0 ${
                  item.done ? 'text-emerald-600' : 'text-muted-foreground/40'
                }`}
                aria-hidden="true"
              />
              <span className={item.done ? 'text-foreground font-medium' : 'text-muted-foreground'}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
