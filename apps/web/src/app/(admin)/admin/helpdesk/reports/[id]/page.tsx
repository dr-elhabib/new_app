'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type HelpdeskReportDetailView,
  HelpdeskReportStatus,
  type HelpdeskSnapshot,
} from '@oriachad/shared';
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  ListTodo,
  Maximize2,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import { JsonViewer } from '@/components/helpdesk/JsonViewer';
import { MessageComposer } from '@/components/helpdesk/MessageComposer';
import { StatusBadge } from '@/components/helpdesk/StatusBadge';
import { ThreadView } from '@/components/helpdesk/ThreadView';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { usePolling } from '@/hooks/use-polling';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';
import { getInitials } from '@/lib/utils';
import { adminHelpdeskService } from '@/services/admin-helpdesk.service';

const QUICK_REPLIES = [
  'تم الإصلاح، يرجى المراجعة',
  'جاري الفحص',
  'طلب تأكيد',
];

export default function AdminHelpdeskReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = use(params);
  const id = Number(rawId);

  const [report, setReport] = useState<HelpdeskReportDetailView | null>(null);
  const [snapshot, setSnapshot] = useState<HelpdeskSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setError('معرّف البلاغ غير صالح.');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    adminHelpdeskService
      .getReport(id)
      .then(async (data) => {
        if (!active) return;
        setReport(data);
        setError(null);
        try {
          const snap = await adminHelpdeskService.fetchSnapshot(id, data.snapshotFileId);
          if (active) setSnapshot(snap);
        } catch {
          /* snapshot optional on transient error */
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذّر تحميل البلاغ.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const poll = useCallback(async () => {
    if (!report) return;
    const lastId = report.messages.at(-1)?.id ?? 0;
    try {
      const newer = await adminHelpdeskService.messagesAfter(id, lastId);
      if (newer.length === 0) return;
      setReport((prev) => {
        if (!prev) return prev;
        const seen = new Set(prev.messages.map((m) => m.id));
        const unique = newer.filter((m) => !seen.has(m.id));
        return unique.length > 0
          ? { ...prev, messages: [...prev.messages, ...unique] }
          : prev;
      });
    } catch {
      /* ignore */
    }
  }, [id, report]);

  usePolling(poll, 5000, Boolean(report));

  const handleSend = async (body: string, images: File[]) => {
    const created = await adminHelpdeskService.postMessage(id, body, images);
    setReport((prev) => {
      if (!prev) return prev;
      if (prev.messages.some((m) => m.id === created.id)) return prev;
      return {
        ...prev,
        status:
          prev.status === HelpdeskReportStatus.SOLVED
            ? HelpdeskReportStatus.SOLVED
            : HelpdeskReportStatus.ANSWERED,
        messages: [...prev.messages, created],
      };
    });
  };

  const runAction = async (fn: () => Promise<HelpdeskReportDetailView>) => {
    setBusy(true);
    try {
      setReport(await fn());
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-muted-foreground">
        جاري تحميل البلاغ…
      </div>
    );
  }

  if (error || !report) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
      >
        {error ?? 'تعذّر العثور على البلاغ.'}
      </div>
    );
  }

  const screenshotUrl =
    report.screenshotFileId !== null
      ? adminHelpdeskService.fileUrl(report.id, report.screenshotFileId)
      : null;

  const createdDay = formatDayAr(report.createdAt.slice(0, 10));
  const createdTime = formatTimeAr(report.createdAt);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link href="/admin/helpdesk/reports" className="hover:text-foreground">
              البلاغات
            </Link>
            <span>/</span>
            <span className="font-medium text-foreground">
              #{report.id} {report.subject}
            </span>
          </div>
          <Link
            href="/admin/helpdesk/reports"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="size-3.5" aria-hidden="true" />
            <span>العودة إلى قائمة البلاغات</span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report.status === HelpdeskReportStatus.SOLVED && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                runAction(() => adminHelpdeskService.setArchived(id, !report.archived))
              }
              className="gap-1.5 rounded-xl bg-card"
            >
              <Archive className="size-3.5" aria-hidden="true" />
              <span>{report.archived ? 'إلغاء الأرشفة' : 'أرشفة'}</span>
            </Button>
          )}

          {report.devTodoId !== null ? (
            <Link
              href={`/admin/dev-todos/${report.devTodoId}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-primary hover:bg-muted/50"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span>عرض المهمة</span>
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                DEV-{report.devTodoId}
              </span>
            </Link>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => runAction(() => adminHelpdeskService.createDevTodo(id))}
              className="gap-1.5 rounded-xl bg-card"
            >
              <ListTodo className="size-3.5" aria-hidden="true" />
              <span>إنشاء مهمة تطوير</span>
            </Button>
          )}

          {report.status !== HelpdeskReportStatus.SOLVED ? (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => runAction(() => adminHelpdeskService.solve(id))}
              className="gap-1.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span>تم الحل</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => runAction(() => adminHelpdeskService.reopen(id))}
              className="gap-1.5 rounded-xl bg-card"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>إعادة فتح البلاغ</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main 2-col + Sidebar 1-col */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          {/* Report Summary Card */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                  #{report.id}
                </span>
                <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px]">
                  v{report.appVersion}
                </span>
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                  {report.captureLevel} CAPTURE
                </span>
              </div>
              <StatusBadge status={report.status} archived={report.archived} />
            </div>

            <h1 className="text-lg font-bold text-foreground">{report.subject}</h1>

            <div className="flex flex-wrap items-center gap-3 border-y border-border/70 py-2.5 text-xs">
              <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                {getInitials(report.adviser?.fullName ?? 'م')}
              </span>
              <span className="font-bold text-foreground">
                {report.adviser?.fullName ?? 'مستشار'}
              </span>
              {report.adviser?.establishmentName && (
                <span className="text-muted-foreground">
                  · {report.adviser.establishmentName}
                </span>
              )}
              <span className="text-muted-foreground">
                · {createdDay}
                {createdTime ? ` · ${createdTime}` : ''}
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-muted-foreground">
                وصف البلاغ
              </span>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {report.description}
              </p>
            </div>
          </section>

          {/* Conversation Card */}
          <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-primary" aria-hidden="true" />
                <h2 className="text-sm font-bold text-foreground">سجل المحادثة مع المستشار</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  {report.messages.length}
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                آخر نشاط: {formatDayAr(report.lastMessageAt.slice(0, 10))}
              </span>
            </div>

            <div className="p-5 space-y-5">
              <ThreadView
                messages={report.messages}
                fileUrl={(fileId) => adminHelpdeskService.fileUrl(report.id, fileId)}
              />

              <div className="border-t border-border/80 pt-4">
                <MessageComposer
                  maxLength={5000}
                  allowImages
                  quickReplies={QUICK_REPLIES}
                  onSend={handleSend}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          {screenshotUrl && (
            <section className="rounded-2xl border border-border bg-card p-3.5 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">لقطة الشاشة المرفقة</span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setZoomOpen(true)}
                    className="h-7 gap-1 px-2 text-[11px]"
                  >
                    <Maximize2 className="size-3" aria-hidden="true" />
                    <span>تكبير</span>
                  </Button>
                  <a
                    href={screenshotUrl}
                    download={`report-${report.id}-screenshot.jpg`}
                    aria-label="تنزيل لقطة الشاشة"
                    className="inline-flex h-7 items-center justify-center rounded-md border border-border bg-card px-2 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  >
                    <Download className="size-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="block w-full overflow-hidden rounded-xl border border-border bg-muted/20"
              >
                <img
                  src={screenshotUrl}
                  alt="لقطة الشاشة"
                  className="max-h-56 w-full object-contain"
                />
              </button>
            </section>
          )}

          {snapshot && (
            <section className="rounded-2xl border border-border bg-card p-3.5 shadow-2xs">
              <JsonViewer
                snapshot={snapshot}
                downloadName={`helpdesk-report-${report.id}.json`}
              />
            </section>
          )}
        </aside>
      </div>

      {screenshotUrl && (
        <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
          <DialogContent className="max-w-4xl">
            <DialogTitle>لقطة الشاشة</DialogTitle>
            <img
              src={screenshotUrl}
              alt="لقطة الشاشة مكبّرة"
              className="max-h-[80vh] w-full object-contain"
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
