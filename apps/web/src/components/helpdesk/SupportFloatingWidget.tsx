'use client';

import { useState } from 'react';
import {
  type HelpdeskSnapshot,
  screenKeyFor,
  type SessionInfo,
} from '@oriachad/shared';
import {
  BadgeCheck,
  Bug,
  Headphones,
  MessageCircle,
  Minus,
  Monitor,
  X,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { captureScreenshot } from '@/lib/helpdesk/capture-screenshot';
import { getCaptureLevel } from '@/lib/helpdesk/request-log';
import { buildSnapshot } from '@/lib/helpdesk/snapshot';
import { ChatPanel } from './ChatPanel';
import { ReportDialog } from './ReportDialog';

export function SupportFloatingWidget({ session }: { session: SessionInfo }) {
  const router = useRouter();
  const pathname = usePathname();
  const screenKey = screenKeyFor(pathname);

  const [menuOpen, setMenuOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [captured, setCaptured] = useState<{
    snapshot: HelpdeskSnapshot;
    screenshot: Blob | null;
  } | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const handleStartReport = async () => {
    if (capturing) return;
    setMenuOpen(false);
    setChatOpen(false);
    setCapturing(true);
    try {
      const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? null;
      const snapshot = await buildSnapshot(
        {
          id: session.user.id,
          role: session.user.role,
          establishmentId: session.user.establishmentId ?? null,
          schoolType: session.user.schoolType ?? null,
        },
        getCaptureLevel(),
        appVersion,
      );
      const screenshot = await captureScreenshot();
      setCaptured({ snapshot, screenshot });
    } finally {
      setCapturing(false);
    }
  };

  const handleOpenChat = () => {
    setMenuOpen(false);
    setChatOpen(true);
  };

  return (
    <>
      <div
        data-shell
        className="fixed bottom-5 left-5 z-40 flex flex-col items-end gap-2 print:hidden"
      >
        {chatOpen && (
          <div
            role="dialog"
            aria-label="محادثة فريق الدعم"
            className="w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
          >
            {/* Dark Header */}
            <div className="flex items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  <Headphones className="size-4" aria-hidden="true" />
                  <span className="absolute -bottom-0.5 -end-0.5 size-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold">محادثة فريق الدعم</span>
                    <BadgeCheck className="size-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="text-[10px] text-slate-300">
                    متصل الآن • نرد عادةً خلال دقائق
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label="تصغير المحادثة"
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Page Context + Official Report Switch */}
            <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/20 px-3.5 py-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground min-w-0">
                <Monitor className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  الصفحة الحالية: <strong className="text-foreground">{screenKey ?? pathname}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={handleStartReport}
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-rose-600 hover:underline"
              >
                <Bug className="size-3" aria-hidden="true" />
                <span>إبلاغ رسمي</span>
              </button>
            </div>

            <ChatPanel helpScreenKey={screenKey} compact />
          </div>
        )}

        {menuOpen && !chatOpen && (
          <div
            role="menu"
            aria-label="خيارات الدعم"
            className="w-64 rounded-2xl border border-border bg-card p-2 shadow-xl space-y-1"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleStartReport}
              disabled={capturing}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-xs font-semibold text-foreground hover:bg-muted/60 transition-colors"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Bug className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-bold">الإبلاغ عن مشكلة</span>
                <span className="block text-[11px] font-normal text-muted-foreground">
                  إرسال لقطة شاشة وتفاصيل تقنية
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={handleOpenChat}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-xs font-semibold text-foreground hover:bg-muted/60 transition-colors"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MessageCircle className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-bold">محادثة فريق الدعم</span>
                <span className="block text-[11px] font-normal text-muted-foreground">
                  طرح سؤال أو استفسار مباشر
                </span>
              </span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (chatOpen) {
              setChatOpen(false);
            } else {
              setMenuOpen((prev) => !prev);
            }
          }}
          disabled={capturing}
          aria-expanded={menuOpen || chatOpen}
          aria-label="الدعم والمساعدة"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground shadow-lg hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {menuOpen || chatOpen ? (
            <X className="size-4" aria-hidden="true" />
          ) : (
            <Headphones className="size-4" aria-hidden="true" />
          )}
          <span>{capturing ? 'جاري الالتقاط…' : 'الدعم'}</span>
        </button>
      </div>

      {captured && (
        <ReportDialog
          open
          onClose={() => setCaptured(null)}
          snapshot={captured.snapshot}
          screenshot={captured.screenshot}
          onRecapture={async () => {
            const fresh = await captureScreenshot();
            setCaptured((prev) => (prev ? { ...prev, screenshot: fresh } : prev));
          }}
          onSuccess={(report) => {
            setCaptured(null);
            router.push(`/helpdesk/${report.id}`);
          }}
        />
      )}
    </>
  );
}
