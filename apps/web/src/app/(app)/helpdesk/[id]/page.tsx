'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  type HelpdeskReportDetailView,
  HelpdeskReportStatus,
} from '@oriachad/shared';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Maximize2,
  MessageSquare,
  Paperclip,
} from 'lucide-react';
import { MessageComposer } from '@/components/helpdesk/MessageComposer';
import { StatusBadge } from '@/components/helpdesk/StatusBadge';
import { ThreadView } from '@/components/helpdesk/ThreadView';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { usePolling } from '@/hooks/use-polling';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { helpdeskService } from '@/services/helpdesk.service';

export default function HelpdeskReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = use(params);
  const id = Number(rawId);

  const [report, setReport] = useState<HelpdeskReportDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [feedbackThanks, setFeedbackThanks] = useState(false);
  const composerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setError('معرّف البلاغ غير صالح.');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    helpdeskService
      .getReport(id)
      .then((data) => {
        if (!active) return;
        setReport(data);
        setError(null);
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

  /** Reloads the whole report: the status is changed by admins and must not go stale. */
  const refreshReport = useCallback(async () => {
    try {
      setReport(await helpdeskService.getReport(id));
    } catch {
      /* ignore transient refresh error; the next poll retries */
    }
  }, [id]);

  const poll = useCallback(async () => {
    if (!report) return;
    const lastId = report.messages.at(-1)?.id ?? 0;
    try {
      const newer = await helpdeskService.messagesAfter(id, lastId);
      if (newer.length === 0) return;
      setReport((prev) => {
        if (!prev) return prev;
        const seen = new Set(prev.messages.map((m) => m.id));
        const unique = newer.filter((m) => !seen.has(m.id));
        return unique.length > 0
          ? { ...prev, messages: [...prev.messages, ...unique] }
          : prev;
      });
      // A support reply usually comes with a status change (answered / solved).
      if (newer.some((m) => m.author === 'SUPPORT')) await refreshReport();
    } catch {
      /* ignore transient poll error */
    }
  }, [id, report, refreshReport]);

  usePolling(poll, 5000, Boolean(report));
  // An admin can solve or reopen without writing: pick that up too.
  usePolling(refreshReport, 30000, Boolean(report));

  const handleSend = async (body: string, images: File[]) => {
    const created = await helpdeskService.postMessage(id, body, images);
    setFeedbackThanks(false);
    setReport((prev) => {
      if (!prev) return prev;
      if (prev.messages.some((m) => m.id === created.id)) return prev;
      // Only admins change the status; an adviser's message leaves it as it is.
      return { ...prev, messages: [...prev.messages, created] };
    });
  };

  const focusComposer = () => {
    const textarea = composerRef.current?.querySelector('textarea');
    textarea?.focus();
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      ? helpdeskService.fileUrl(report.id, report.screenshotFileId)
      : null;

  const isSolved = report.status === HelpdeskReportStatus.SOLVED;
  const isAnsweredOrSolved =
    report.status === HelpdeskReportStatus.ANSWERED || isSolved;

  const createdDay = formatDayAr(report.createdAt.slice(0, 10));
  const createdTime = formatTimeAr(report.createdAt);
  const solvedDay = report.solvedAt ? formatDayAr(report.solvedAt.slice(0, 10)) : null;
  const solvedTime = report.solvedAt ? formatTimeAr(report.solvedAt) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Top header & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link href="/helpdesk" className="hover:text-foreground transition-colors">
              بلاغاتي
            </Link>
            <span>/</span>
            <span className="font-medium text-foreground">تفاصيل البلاغ #{report.id}</span>
          </div>
          <Link
            href="/helpdesk"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowRight className="size-3.5" aria-hidden="true" />
            <span>العودة إلى بلاغاتي</span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2" />
      </div>

      {/* Main 2-col + sidebar 1-col layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Report Summary Card */}
          <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                    #{report.id}
                  </span>
                  <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                    مشكلة تقنية
                  </span>
                  <span className="text-muted-foreground">
                    أُرسل يوم {createdDay}
                    {createdTime ? ` · ${createdTime}` : ''}
                  </span>
                </div>
                <StatusBadge status={report.status} archived={report.archived} />
              </div>

              <h1 className="text-lg font-bold text-foreground">{report.subject}</h1>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-muted-foreground">
                  تفاصيل البلاغ
                </span>
                <div className="rounded-xl border border-border/70 bg-muted/25 p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                  {report.description}
                </div>
              </div>

              {screenshotUrl && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Paperclip className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      <span>المرفقات المرسلة مع البلاغ (1)</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      انقر على الصورة للمعاينة المكبّرة
                    </span>
                  </div>

                  <div className="inline-block overflow-hidden rounded-xl border border-border bg-muted/20">
                    <button
                      type="button"
                      onClick={() => setZoomOpen(true)}
                      className="group relative block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <img
                        src={screenshotUrl}
                        alt="لقطة الشاشة"
                        className="max-h-52 w-72 object-cover transition-opacity group-hover:opacity-90"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-card/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm">
                          <Maximize2 className="size-3.5" aria-hidden="true" />
                          <span>معاينة كاملة</span>
                        </span>
                      </span>
                    </button>
                    <div className="flex items-center justify-between border-t border-border bg-card px-3 py-1.5 text-[11px] text-muted-foreground">
                      <span>screenshot.jpg</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {isSolved && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200/80 bg-emerald-50/70 px-5 py-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    {feedbackThanks
                      ? 'شكراً لتأكيدك! يسعدنا أن المشكلة قد حُلّت.'
                      : 'تم إغلاق هذا البلاغ كمحلول. هل تم حل مشكلتك بنجاح؟'}
                  </span>
                </span>
                {!feedbackThanks && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setFeedbackThanks(true)}
                      className="h-7 rounded-lg bg-white text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                    >
                      نعم، شكراً
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={focusComposer}
                      className="h-7 rounded-lg bg-white text-xs text-foreground"
                    >
                      المشكلة مستمرة
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Conversation & Replies Card */}
          <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="size-4 text-primary" aria-hidden="true" />
                <h2 className="text-sm font-bold text-foreground">المحادثة والردود</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  {report.messages.length}
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                يتم تحديث الردود تلقائياً كل 5 ثوانٍ
              </span>
            </div>

            <div className="p-5 space-y-5">
              <ThreadView
                messages={report.messages}
                fileUrl={(fileId) => helpdeskService.fileUrl(report.id, fileId)}
              />

              <div ref={composerRef} className="border-t border-border/80 pt-4">
                <MessageComposer maxLength={5000} allowImages onSend={handleSend} />
              </div>
            </div>
          </section>
        </div>

        {/* Sidebar Column */}
        <aside className="space-y-4">
          {/* Report Metadata Card */}
          <section className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
              <h2 className="text-xs font-bold text-foreground">معلومات البلاغ</h2>
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                #{report.id}
              </span>
            </div>

            <dl className="divide-y divide-border/60 text-xs">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">الحالة الحالية</dt>
                <dd>
                  <StatusBadge status={report.status} archived={report.archived} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">المسار</dt>
                <dd className="font-mono text-[11px] text-foreground truncate max-w-44" dir="ltr">
                  {report.route ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">تاريخ الإرسال</dt>
                <dd className="font-medium text-foreground">{createdDay}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">الإصدار</dt>
                <dd className="font-mono text-[11px] text-foreground" dir="ltr">
                  {report.appVersion}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">الجهة المعالجة</dt>
                <dd className="font-medium text-foreground">فريق الدعم</dd>
              </div>
            </dl>
          </section>

          {/* Status Timeline Card */}
          <section className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
            <h2 className="border-b border-border/70 pb-2.5 text-xs font-bold text-foreground">
              مسار معالجة البلاغ
            </h2>

            <ol className="space-y-4 ps-1 text-xs">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground">تم استلام البلاغ</p>
                  <p className="text-[11px] text-muted-foreground">
                    {createdDay}
                    {createdTime ? ` · ${createdTime}` : ''}
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                {isAnsweredOrSolved ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Clock className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
                )}
                <div className="space-y-0.5">
                  <p
                    className={cn(
                      'font-semibold',
                      isAnsweredOrSolved ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    قيد المراجعة من فريق الدعم
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isAnsweredOrSolved ? 'تمت المراجعة والرد' : 'بانتظار ردّ فريق الدعم'}
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                {isSolved ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <span className="mt-1 size-3.5 shrink-0 rounded-full border-2 border-border bg-muted" />
                )}
                <div className="space-y-0.5">
                  <p
                    className={cn(
                      'font-semibold',
                      isSolved ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    تم حل البلاغ
                  </p>
                  {solvedDay && (
                    <p className="text-[11px] text-muted-foreground">
                      {solvedDay}
                      {solvedTime ? ` · ${solvedTime}` : ''}
                    </p>
                  )}
                </div>
              </li>
            </ol>
          </section>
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
