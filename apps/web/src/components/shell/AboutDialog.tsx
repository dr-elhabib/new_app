'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Info, Sparkles } from 'lucide-react';
import type { AboutInfo } from '@oriachad/shared';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { aboutService } from '@/services/about.service';

/** "عن التطبيق": version, build time and the changelog. */
export function AboutDialog({
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (val: boolean) => {
    if (controlledOnOpenChange) controlledOnOpenChange(val);
    if (!isControlled) setInternalOpen(val);
  };

  const [about, setAbout] = useState<AboutInfo | null>(null);

  useEffect(() => {
    if (open && !about) {
      aboutService
        .get()
        .then(setAbout)
        .catch(() => undefined);
    }
  }, [open, about]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        <DialogTrigger asChild>
          <button
            type="button"
            title="عن التطبيق"
            aria-label="عن التطبيق"
            className="size-9 rounded-xl border border-border/70 bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors flex items-center justify-center shadow-3xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Info className="size-4" aria-hidden="true" />
            <span className="sr-only">عن التطبيق</span>
          </button>
        </DialogTrigger>
      )}

      <DialogContent side="center" className="max-w-xl p-0 overflow-hidden rounded-2xl flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0 pe-12">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
              <Sparkles className="size-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                أوريّاشاد 2
              </DialogTitle>
              <p className="text-[11px] text-muted-foreground">
                المنصة المتكاملة لمستشاري التوجيه والإرشاد المدرسي والمهني
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
          {about ? (
            <>
              <div className="flex items-center justify-between rounded-xl bg-muted/40 p-3 text-xs border border-border/60">
                <span className="text-muted-foreground">رقم الإصدار الحالي</span>
                <span className="font-mono font-bold text-primary px-2 py-0.5 rounded-md bg-primary/10">
                  v{about.version}
                </span>
              </div>
              {about.builtAt && (
                <p className="text-[11px] text-muted-foreground">
                  تاريخ البناء: <span className="font-medium text-foreground">{about.builtAt}</span>
                </p>
              )}

              <div className="pt-2">
                <h3 className="text-xs font-bold text-foreground mb-3 flex items-center gap-2">
                  <span>سجل التحديثات وما الجديد</span>
                </h3>
                <div className="space-y-3">
                  {about.changelog.map((c) => (
                    <div
                      key={c.version}
                      className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2 shadow-3xs"
                    >
                      <div className="text-xs font-semibold text-foreground flex items-center justify-between">
                        <span className="font-mono text-primary font-bold">الإصدار {c.version}</span>
                        <span className="text-[11px] text-muted-foreground">{c.date}</span>
                      </div>
                      <ul className="list-disc space-y-1.5 ps-4 text-xs text-muted-foreground leading-relaxed">
                        {c.itemsAr.map((it, i) => (
                          <li key={i}>{it}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-xs text-muted-foreground">جاري التحميل…</div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-border bg-muted/20 flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium text-foreground hover:bg-muted transition-colors shadow-3xs"
          >
            إغلاق
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
