'use client';

import { AnnouncementKind, type AnnouncementView } from '@oriachad/shared';
import { ArrowLeft, Bug, Check, ExternalLink, Megaphone, Rocket, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Markdown } from '@/components/help/Markdown';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { announcementsService } from '@/services/announcements.service';
import { ANNOUNCEMENT_KIND_META } from './announcement-meta';

function KindIcon({ kind, className }: { kind: AnnouncementKind; className?: string }) {
  switch (kind) {
    case AnnouncementKind.AD:
      return <Megaphone className={className} aria-hidden="true" />;
    case AnnouncementKind.FEATURE:
      return <Sparkles className={className} aria-hidden="true" />;
    case AnnouncementKind.VERSION:
      return <Rocket className={className} aria-hidden="true" />;
    case AnnouncementKind.BUGFIX:
      return <Bug className={className} aria-hidden="true" />;
  }
}

/** Presentational popup body shared with the admin live preview. */
export function AnnouncementCardContent({
  announcement,
  index,
  total,
  submitting,
  onMarkRead,
  onCtaClick,
}: {
  announcement: Pick<
    AnnouncementView,
    'titleAr' | 'bodyMd' | 'kind' | 'versionTag' | 'imageUrl' | 'ctaLabel' | 'ctaHref'
  >;
  index?: number;
  total?: number;
  submitting?: boolean;
  onMarkRead?: () => void;
  onCtaClick?: () => void;
}) {
  const kindMeta = ANNOUNCEMENT_KIND_META[announcement.kind];
  const isExternal = Boolean(announcement.ctaHref && /^https?:\/\//i.test(announcement.ctaHref));
  const [imgError, setImgError] = useState(false);
  const validImageUrl =
    announcement.imageUrl &&
    (announcement.imageUrl.startsWith('/') || /^https?:\/\//i.test(announcement.imageUrl))
      ? announcement.imageUrl
      : null;

  useEffect(() => {
    setImgError(false);
  }, [announcement.imageUrl]);

  return (
    <div dir="rtl" className="flex flex-col max-h-[85vh] bg-card">
      <div className={`h-1.5 w-full shrink-0 ${kindMeta.accentBarClass}`} />

      <div className="px-6 py-4 border-b border-border/80 bg-muted/20 flex items-center justify-between gap-3 shrink-0 pe-12">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${kindMeta.iconBgClass}`}>
            <KindIcon kind={announcement.kind} className="size-4" />
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${kindMeta.badgeClass}`}
          >
            {kindMeta.labelAr}
          </span>
          {announcement.versionTag && (
            <span
              dir="ltr"
              className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-mono font-medium text-slate-700"
            >
              {announcement.versionTag}
            </span>
          )}
        </div>
        {total !== undefined && total > 1 && index !== undefined && (
          <span
            dir="ltr"
            className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground"
          >
            {index + 1} / {total}
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
        {validImageUrl && !imgError && (
          <div className="overflow-hidden rounded-xl border border-border/80 bg-muted/20 shadow-xs">
            <img
              src={validImageUrl}
              alt={announcement.titleAr}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full max-h-56 object-cover"
            />
          </div>
        )}
        {validImageUrl && imgError && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
            تعذّر تحميل الصورة — تأكد من أن الرابط مباشر ومتاح للعرض.
          </div>
        )}

        <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
          {announcement.titleAr}
        </h3>

        <div className="text-sm text-foreground/90 leading-relaxed prose prose-sm max-w-none">
          <Markdown source={announcement.bodyMd} />
        </div>
      </div>

      <div className="px-6 py-4 border-t border-border/80 bg-muted/15 flex flex-wrap items-center justify-between gap-3 shrink-0">
        {announcement.ctaLabel && announcement.ctaHref ? (
          isExternal ? (
            <a
              href={announcement.ctaHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onCtaClick}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/15 transition-colors"
            >
              <span>{announcement.ctaLabel}</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          ) : (
            <Link
              href={announcement.ctaHref}
              onClick={onCtaClick}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/15 transition-colors"
            >
              <span>{announcement.ctaLabel}</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          )
        ) : (
          <span />
        )}

        <Button
          type="button"
          onClick={onMarkRead}
          disabled={submitting}
          className="gap-2 rounded-xl px-5 shadow-xs"
        >
          <Check className="size-4" aria-hidden="true" />
          <span>{submitting ? 'جارٍ التأكيد…' : 'قرأت هذا'}</span>
        </Button>
      </div>
    </div>
  );
}

/** Self-contained popup that loads unread announcements for the current user and lets them dismiss permanently. */
export function AnnouncementPopup() {
  const [queue, setQueue] = useState<AnnouncementView[]>([]);
  const [dismissedForSession, setDismissedForSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    announcementsService.listUnread().then((items) => {
      if (active && items.length > 0) {
        setQueue(items);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const current = queue[0] ?? null;
  const open = !dismissedForSession && current !== null;

  const markCurrentRead = async () => {
    if (!current || submitting) return;
    setSubmitting(true);
    try {
      await announcementsService.markRead(current.id);
    } catch {
      // Advance locally even if offline; server endpoint is idempotent on retry.
    } finally {
      setSubmitting(false);
      setQueue((prev) => prev.slice(1));
    }
  };

  if (!current) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setDismissedForSession(true);
      }}
    >
      <DialogContent side="center" className="max-w-2xl w-[92vw] p-0 overflow-hidden rounded-2xl shadow-2xl border-border/80">
        <DialogTitle className="sr-only">{current.titleAr}</DialogTitle>
        <AnnouncementCardContent
          announcement={current}
          index={0}
          total={queue.length}
          submitting={submitting}
          onMarkRead={markCurrentRead}
          onCtaClick={markCurrentRead}
        />
      </DialogContent>
    </Dialog>
  );
}
