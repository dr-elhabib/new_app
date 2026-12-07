'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, HelpCircle } from 'lucide-react';
import { type HelpArticleView, screenKeyFor } from '@oriachad/shared';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { helpService } from '@/services/help.service';
import { HelpAnalysisVisual } from './HelpAnalysisVisual';
import { HelpSupportMedia } from './HelpSupportMedia';
import { Markdown } from './Markdown';

/** "؟" in the header: opens the article of the current page in a side drawer. */
export function HelpButton({
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} = {}) {
  const pathname = usePathname();
  const screenKey = screenKeyFor(pathname);
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (val: boolean) => {
    if (controlledOnOpenChange) controlledOnOpenChange(val);
    if (!isControlled) setInternalOpen(val);
  };

  const [article, setArticle] = useState<HelpArticleView | null>(null);
  const [error, setError] = useState(false);

  // A different page means a different article.
  useEffect(() => {
    setArticle(null);
    setError(false);
  }, [screenKey]);

  useEffect(() => {
    if (!open || !screenKey || article) return;
    helpService
      .forScreen(screenKey)
      .then(setArticle)
      .catch(() => setError(true));
  }, [open, screenKey, article]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label="مساعدة حول هذه الصفحة"
            title="مساعدة حول هذه الصفحة"
            className="size-9 rounded-xl border border-border/70 bg-card text-sm font-bold text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors shadow-3xs flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            ؟
          </button>
        </DialogTrigger>
      )}

      <DialogContent
        side="start"
        className="w-full max-w-xl p-0 flex flex-col h-full rounded-none border-e border-border shadow-2xl bg-card"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/20 px-6 py-4 shrink-0 pe-12">
          <div className="flex items-center gap-2">
            <HelpCircle className="size-4 text-primary" aria-hidden="true" />
            <DialogTitle className="text-base font-bold text-foreground">
              {article?.titleAr ?? 'المساعدة والتعليمات'}
            </DialogTitle>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 text-xs leading-relaxed space-y-4">
          <HelpAnalysisVisual screenKey={screenKey} />
          {article ? (
            <>
              {article.supportUrl && (
                <HelpSupportMedia url={article.supportUrl} title={article.titleAr} />
              )}
              <Markdown source={article.bodyMd} />
            </>
          ) : error || !screenKey ? (
            <div className="rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground">
              لا توجد مقالة مساعدة مخصصة لهذه الصفحة بعد.
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-muted-foreground">
              جاري تحميل دليل المساعدة…
            </div>
          )}
        </div>

        <div className="border-t border-border bg-muted/20 px-6 py-3.5 shrink-0">
          <Link
            href="/help"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="text-xs text-primary font-semibold hover:underline flex items-center gap-1.5"
          >
            <span>الانتقال إلى مركز المساعدة الكامل</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
