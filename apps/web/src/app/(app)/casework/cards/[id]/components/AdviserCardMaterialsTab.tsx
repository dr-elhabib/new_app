import type { TechnicalCardDetail } from '@oriachad/shared';
import type { AdviserCardDraft } from './useAdviserCardForm';

interface AdviserCardMaterialsTabProps {
  card: TechnicalCardDetail;
  draft: AdviserCardDraft;
  isOwner: boolean;
  onPatch: (patch: Partial<AdviserCardDraft>) => void;
}

/** Materials, evaluation notes, and illustration link tab for the adviser technical card. */
export function AdviserCardMaterialsTab({
  card,
  draft,
  isOwner,
  onPatch,
}: AdviserCardMaterialsTabProps) {
  if (!isOwner) {
    return (
      <div className="space-y-4 text-xs text-foreground">
        <div>
          <h3 className="font-bold text-muted-foreground mb-1.5">الوسائل المادية والتجهيزات</h3>
          <p className="p-3.5 rounded-xl border border-border/80 bg-muted/15 leading-relaxed whitespace-pre-wrap">
            {card.materielToots || 'لا توجد وسائل مادية محددة.'}
          </p>
        </div>
        <div>
          <h3 className="font-bold text-muted-foreground mb-1.5">الملاحظات والتوجيهات التقويمية</h3>
          <p className="p-3.5 rounded-xl border border-border/80 bg-muted/15 leading-relaxed whitespace-pre-wrap">
            {card.feedback || 'لا توجد ملاحظات تقويمية مسجلة.'}
          </p>
        </div>
        {card.image && (
          <div>
            <h3 className="font-bold text-muted-foreground mb-1.5">المخطط التوضيحي</h3>
            <a
              href={card.image}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline font-mono"
            >
              معاينة الرابط ↗
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="card-materials" className="text-xs font-bold text-foreground block mb-1.5">
          الوسائل المادية والتجهيزات
        </label>
        <textarea
          id="card-materials"
          aria-label="الوسائل المادية والتجهيزات"
          rows={4}
          value={draft.materielToots}
          onChange={(e) => onPatch({ materielToots: e.target.value })}
          placeholder="قائمة التجهيزات والوسائل المادية المطلوبة لتنفيذ البطاقة..."
          className="w-full border border-border/80 rounded-xl p-3 text-sm bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div>
        <label htmlFor="card-feedback" className="text-xs font-bold text-foreground block mb-1.5">
          الملاحظات والتوجيهات التقويمية
        </label>
        <textarea
          id="card-feedback"
          aria-label="الملاحظات والتوجيهات التقويمية"
          rows={4}
          value={draft.feedback}
          onChange={(e) => onPatch({ feedback: e.target.value })}
          placeholder="ملاحظات وتوجيهات خاصة بالمتابعة والتقويم..."
          className="w-full border border-border/80 rounded-xl p-3 text-sm bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div>
        <label htmlFor="card-image" className="text-xs font-bold text-foreground block mb-1.5">
          رابط الصورة أو المخطط التوضيحي
        </label>
        <input
          id="card-image"
          aria-label="رابط الصورة أو المخطط التوضيحي"
          type="text"
          dir="ltr"
          value={draft.image}
          onChange={(e) => onPatch({ image: e.target.value })}
          placeholder="https://example.com/card-diagram.png"
          className="w-full border border-border/80 rounded-xl p-2.5 text-sm bg-background font-mono focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>
    </div>
  );
}
