import { TimeType } from '@oriachad/shared';
import { Clock, Infinity as InfinityIcon, LayoutGrid, Sparkles } from 'lucide-react';
import {
  ALGERIAN_MONTHS,
  TIME_TYPE_CONFIG,
  WEEKS_OF_MONTH,
  type AdviserCardDraft,
} from './useAdviserCardForm';

interface AdviserCardBasicInfoProps {
  draft: AdviserCardDraft;
  isOwner: boolean;
  onPatch: (patch: Partial<AdviserCardDraft>) => void;
}

const TIME_TYPE_BUTTONS = [
  { value: TimeType.TEMPORARY, label: 'مؤقت (محدد بزمن)', icon: Clock },
  { value: TimeType.PERMANENT, label: 'دائم (طوال السنة)', icon: InfinityIcon },
  { value: TimeType.ON_ORDER, label: 'حسب الطلب', icon: Sparkles },
] as const;

/** Basic info card for the adviser technical card editor. */
export function AdviserCardBasicInfo({ draft, isOwner, onPatch }: AdviserCardBasicInfoProps) {
  const timeConf = TIME_TYPE_CONFIG[draft.timeType] ?? {
    label: draft.timeType,
    cls: 'bg-muted text-muted-foreground border-border',
  };

  return (
    <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-xs space-y-5">
      <div className="flex items-center gap-2 border-b border-border/60 pb-3">
        <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <LayoutGrid className="size-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-foreground">البيانات الأساسية</h2>
          <p className="text-xs text-muted-foreground">
            عنوان البطاقة، طبيعة التوقيت، وشهر وأسبوع الإنجاز المبرمج
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="card-title-ar" className="text-xs font-bold text-foreground block mb-1.5">
            عنوان البطاقة (بالعربية) <span className="text-destructive">*</span>
          </label>
          <input
            id="card-title-ar"
            required
            value={draft.titleAr}
            onChange={(e) => onPatch({ titleAr: e.target.value })}
            placeholder="عنوان البطاقة التقنية..."
            className="w-full border rounded-xl p-2.5 text-sm bg-background border-border/80 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label
              htmlFor="time-type-select"
              className="text-xs font-bold text-foreground block mb-1.5"
            >
              طبيعة التوقيت
            </label>
            {isOwner ? (
              <>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted/50 border border-border/60 rounded-xl">
                  {TIME_TYPE_BUTTONS.map(({ value, label, icon: Icon }) => {
                    const active = draft.timeType === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => onPatch({ timeType: value })}
                        className={`h-8 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? 'bg-primary text-primary-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
                <select
                  id="time-type-select"
                  aria-label="طبيعة التوقيت"
                  value={draft.timeType}
                  onChange={(e) => onPatch({ timeType: e.target.value as TimeType })}
                  className="sr-only"
                >
                  <option value={TimeType.TEMPORARY}>مؤقت (TEMPORARY)</option>
                  <option value={TimeType.PERMANENT}>دائم (PERMANENT)</option>
                  <option value={TimeType.ON_ORDER}>حسب الطلب (ON_ORDER)</option>
                </select>
              </>
            ) : (
              <div className="inline-flex items-center px-3 py-2 rounded-xl border border-border/80 bg-muted/30 text-xs font-semibold text-foreground">
                {timeConf.label}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="card-run-month" className="text-xs font-bold text-foreground block mb-1.5">
              شهر الإنجاز
            </label>
            {isOwner ? (
              <select
                id="card-run-month"
                aria-label="شهر الإنجاز"
                value={draft.runMonth ?? ''}
                onChange={(e) =>
                  onPatch({ runMonth: e.target.value ? Number(e.target.value) : null })
                }
                className="w-full h-10 border border-border/80 rounded-xl px-3 text-xs bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">غير محدد</option>
                {ALGERIAN_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="h-10 flex items-center px-3 rounded-xl border border-border/80 bg-muted/30 text-xs font-medium text-foreground">
                {draft.runMonth
                  ? ALGERIAN_MONTHS.find((m) => m.value === draft.runMonth)?.label ??
                    `الشهر ${draft.runMonth}`
                  : 'غير محدد'}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="card-run-week" className="text-xs font-bold text-foreground block mb-1.5">
              أسبوع الإنجاز
            </label>
            {isOwner ? (
              <select
                id="card-run-week"
                aria-label="أسبوع الإنجاز"
                value={draft.runWeek ?? ''}
                onChange={(e) =>
                  onPatch({ runWeek: e.target.value ? Number(e.target.value) : null })
                }
                className="w-full h-10 border border-border/80 rounded-xl px-3 text-xs bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">غير محدد</option>
                {WEEKS_OF_MONTH.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="h-10 flex items-center px-3 rounded-xl border border-border/80 bg-muted/30 text-xs font-medium text-foreground">
                {draft.runWeek
                  ? WEEKS_OF_MONTH.find((w) => w.value === draft.runWeek)?.label ??
                    `الأسبوع ${draft.runWeek}`
                  : 'غير محدد'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
