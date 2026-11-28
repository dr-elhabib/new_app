import { type CardStepKind, STEP_KIND_OPTIONS } from '@oriachad/shared';
import { ListTree, Plus, Trash2 } from 'lucide-react';
import { CardStepTargetPicker } from '@/components/cards/CardStepTargetPicker';
import type { StepRow } from './useAdviserCardForm';

interface AdviserCardStepsTabProps {
  plannedStart: string;
  plannedEnd: string;
  steps: StepRow[];
  onDatesChange: (patch: { plannedStart?: string; plannedEnd?: string }) => void;
  onAddStep: () => void;
  onUpdateStep: (idx: number, patch: Partial<StepRow>) => void;
  onRemoveStep: (idx: number) => void;
  onToggleDep: (idx: number, depPos: number) => void;
}

/** Planned dates and procedural steps editor tab for the adviser technical card. */
export function AdviserCardStepsTab({
  plannedStart,
  plannedEnd,
  steps,
  onDatesChange,
  onAddStep,
  onUpdateStep,
  onRemoveStep,
  onToggleDep,
}: AdviserCardStepsTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border border-border/80 rounded-xl bg-muted/15">
        <div>
          <label htmlFor="card-start" className="text-xs font-bold text-foreground block mb-1.5">
            البداية المخططة
          </label>
          <input
            id="card-start"
            type="date"
            value={plannedStart}
            onChange={(e) => onDatesChange({ plannedStart: e.target.value })}
            className="w-full border border-border/80 rounded-xl p-2.5 text-xs bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div>
          <label htmlFor="card-end" className="text-xs font-bold text-foreground block mb-1.5">
            النهاية المخططة
          </label>
          <input
            id="card-end"
            type="date"
            value={plannedEnd}
            min={plannedStart || undefined}
            onChange={(e) => onDatesChange({ plannedEnd: e.target.value })}
            className="w-full border border-border/80 rounded-xl p-2.5 text-xs bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">الخطوات الإجرائية</h3>
          <p className="text-xs text-muted-foreground">
            رتّب الخطوات وحدد نوع الإجراء والاعتماديات بين المراحل
          </p>
        </div>
        {steps.length > 0 && (
          <button
            type="button"
            onClick={onAddStep}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-input bg-background px-3 text-xs font-semibold hover:bg-muted transition-colors"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>إضافة خطوة</span>
          </button>
        )}
      </div>

      {steps.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-border/80 bg-muted/20 space-y-4">
          <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
            <ListTree className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-foreground">لا توجد خطوات بعد</h4>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              يمكن إنهاء مهمة بلا خطوات مباشرةً مع ملاحظة، أو إضافة خطوات تنفيذية منظمة.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddStep}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold transition shadow-xs"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>إضافة خطوة</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {steps.map((step, idx) => (
            <div
              key={step.position}
              className="p-4 border border-border/80 rounded-xl bg-background space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="size-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center tabular-nums">
                    {step.position}
                  </span>
                  <span className="font-bold text-xs text-foreground">الخطوة #{step.position}</span>
                  {step.origin === 'OWN' && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-violet-500/10 text-violet-700 border border-violet-500/20">
                      خطوة خاصة
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveStep(idx)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-destructive hover:bg-destructive/10 rounded-lg transition-colors font-medium"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  <span>حذف</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  aria-label="عنوان الخطوة"
                  value={step.titleAr}
                  onChange={(e) => onUpdateStep(idx, { titleAr: e.target.value })}
                  placeholder="عنوان الخطوة..."
                  className="md:col-span-2 border border-border/80 rounded-xl p-2.5 text-xs bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  required
                />
                <select
                  aria-label="نوع الخطوة"
                  value={step.kind}
                  onChange={(e) => {
                    const nextKind = e.target.value as CardStepKind;
                    onUpdateStep(idx, {
                      kind: nextKind,
                      target: nextKind === step.kind ? step.target : null,
                    });
                  }}
                  className="border border-border/80 rounded-xl p-2.5 text-xs bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {STEP_KIND_OPTIONS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.labelAr}
                    </option>
                  ))}
                </select>
              </div>

              <CardStepTargetPicker
                kind={step.kind}
                value={step.target}
                onChange={(target) => onUpdateStep(idx, { target })}
              />

              {steps.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-muted-foreground">تعتمد على:</span>
                  {steps
                    .filter((o) => o.position !== step.position)
                    .map((o) => {
                      const active = step.dependsOnPositions.includes(o.position);
                      return (
                        <button
                          key={o.position}
                          type="button"
                          onClick={() => onToggleDep(idx, o.position)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] border transition-colors ${
                            active
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'border-input bg-background hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          #{o.position} {o.titleAr ? `(${o.titleAr.slice(0, 15)})` : ''}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
