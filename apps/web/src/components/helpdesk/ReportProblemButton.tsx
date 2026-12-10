'use client';

import { useState } from 'react';
import { type HelpdeskSnapshot, type SessionInfo } from '@oriachad/shared';
import { Bug, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { captureScreenshot } from '@/lib/helpdesk/capture-screenshot';
import { getCaptureLevel } from '@/lib/helpdesk/request-log';
import { buildSnapshot } from '@/lib/helpdesk/snapshot';
import { ReportDialog } from './ReportDialog';

export function ReportProblemButton({
  session,
  variant = 'header',
}: {
  session: SessionInfo;
  variant?: 'header' | 'primary';
}) {
  const router = useRouter();
  const [capturing, setCapturing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [captured, setCaptured] = useState<{
    snapshot: HelpdeskSnapshot;
    screenshot: Blob | null;
  } | null>(null);

  const captureNow = async () => {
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
    return { snapshot, screenshot };
  };

  const handleClick = async () => {
    if (capturing) return;
    setCapturing(true);
    setFailed(false);
    try {
      setCaptured(await captureNow());
    } catch {
      setFailed(true);
    } finally {
      setCapturing(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={capturing}
        aria-label={variant === 'primary' ? 'إبلاغ عن مشكلة جديدة' : 'الإبلاغ عن مشكلة'}
        title="الإبلاغ عن مشكلة"
        className={
          variant === 'primary'
            ? 'inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60'
            : 'inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/80 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/80 transition-colors shadow-3xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60'
        }
      >
        {variant === 'primary' ? (
          <>
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            <span>{capturing ? 'جاري الالتقاط…' : 'إبلاغ عن مشكلة جديدة'}</span>
          </>
        ) : (
          <>
            <Bug className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">
              {capturing ? 'جاري الالتقاط…' : 'إبلاغ عن مشكلة'}
            </span>
          </>
        )}
      </button>

      {failed && (
        <span role="alert" className="text-[11px] text-destructive">
          تعذّر تجهيز البلاغ، حاول مرة أخرى.
        </span>
      )}

      {captured && (
        <ReportDialog
          open
          onClose={() => setCaptured(null)}
          snapshot={captured.snapshot}
          screenshot={captured.screenshot}
          onRecapture={async () => {
            // The dialog is open: leave it out so the image shows the page, not the dialog.
            const fresh = await captureScreenshot({ excludeOpenDialogs: true });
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
