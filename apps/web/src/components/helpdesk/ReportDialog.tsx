'use client';

import { useEffect, useState } from 'react';
import {
  helpdeskReportCreateSchema,
  type HelpdeskReportDetailView,
  type HelpdeskSnapshot,
} from '@oriachad/shared';
import {
  Bug,
  Eye,
  Gauge,
  ImagePlus,
  Layout,
  Lightbulb,
  RefreshCw,
  Send,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { helpdeskService } from '@/services/helpdesk.service';

const REPORT_TYPES = [
  { id: 'bug', label: 'خلل تقني', icon: Bug },
  { id: 'ui', label: 'مشكلة عرض', icon: Layout },
  { id: 'perf', label: 'بطء / توقف', icon: Gauge },
  { id: 'idea', label: 'اقتراح تحسين', icon: Lightbulb },
] as const;

export function ReportDialog({
  open,
  onClose,
  snapshot,
  screenshot,
  onRecapture,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  snapshot: HelpdeskSnapshot;
  screenshot: Blob | null;
  onRecapture?: () => Promise<void>;
  onSuccess: (report: HelpdeskReportDetailView) => void;
}) {
  const [reportType, setReportType] = useState<string>('bug');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [manualImage, setManualImage] = useState<File | null>(null);
  const [includeAutoScreenshot, setIncludeAutoScreenshot] = useState(true);
  const [recapturing, setRecapturing] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const effectiveImage =
    manualImage ?? (includeAutoScreenshot ? screenshot : null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!effectiveImage) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(effectiveImage);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [effectiveImage]);

  useEffect(() => {
    if (!open) {
      setReportType('bug');
      setSubject('');
      setDescription('');
      setManualImage(null);
      setIncludeAutoScreenshot(true);
      setZoomOpen(false);
      setError(null);
    }
  }, [open]);

  const handleRecapture = async () => {
    if (!onRecapture || recapturing) return;
    setRecapturing(true);
    try {
      await onRecapture();
      setManualImage(null);
      setIncludeAutoScreenshot(true);
    } finally {
      setRecapturing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = helpdeskReportCreateSchema.safeParse({ subject, description });
    if (!parsed.success) {
      setError('يرجى إدخال عنوان المشكلة ووصفها بشكل صحيح.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await helpdeskService.createReport(
        parsed.data,
        snapshot,
        effectiveImage,
      );
      onSuccess(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال البلاغ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
        <DialogContent className="max-w-xl p-0 overflow-hidden">
          <DialogHeader className="border-b border-border/80 bg-muted/20 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
                <Bug className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-0.5 text-start">
                <DialogTitle className="text-base font-bold">الإبلاغ عن مشكلة</DialogTitle>
                <DialogDescription className="text-xs">
                  ساعدنا على تحسين المنصة وسيتولى فريق الدعم معالجة بلاغك في أقرب وقت
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
            {/* Screenshot Section */}
            <div className="rounded-xl border border-border bg-muted/15 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  {screenshot && (
                    <input
                      type="checkbox"
                      id="include-auto-screenshot"
                      checked={includeAutoScreenshot && !manualImage}
                      onChange={(e) => {
                        setManualImage(null);
                        setIncludeAutoScreenshot(e.target.checked);
                      }}
                      className="rounded border-input"
                    />
                  )}
                  <label
                    htmlFor="include-auto-screenshot"
                    className="font-semibold text-foreground"
                  >
                    لقطة الشاشة الملتقطة
                  </label>
                  {screenshot && !manualImage && includeAutoScreenshot && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      ملتقطة تلقائياً
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {onRecapture && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleRecapture}
                      disabled={recapturing}
                      className="h-7 gap-1 px-2 text-[11px] bg-card"
                    >
                      <RefreshCw
                        className={cn('size-3', recapturing && 'animate-spin')}
                        aria-hidden="true"
                      />
                      <span>إعادة الالتقاط</span>
                    </Button>
                  )}
                  <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-medium hover:bg-muted/60">
                    <Upload className="size-3" aria-hidden="true" />
                    <span>رفع بديل</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={(e) => setManualImage(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {previewUrl ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-2.5">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-mono text-xs font-semibold text-foreground" dir="ltr">
                      {manualImage ? manualImage.name : 'screenshot.jpg'}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      انقر على الصورة المصغّرة للمعاينة الكاملة قبل إرسال البلاغ
                    </p>
                    <div className="flex items-center gap-3 pt-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setZoomOpen(true)}
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        <Eye className="size-3" aria-hidden="true" />
                        <span>معاينة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setManualImage(null);
                          setIncludeAutoScreenshot(false);
                        }}
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                        <span>إزالة الصورة</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="shrink-0 overflow-hidden rounded-lg border border-border bg-muted/20"
                  >
                    <img
                      src={previewUrl}
                      alt="لقطة الشاشة الملتقطة"
                      className="h-16 w-28 object-cover"
                    />
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-card p-4 text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    تعذّر التقاط الصورة — يمكنك إرفاق صورة
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted/60">
                    <ImagePlus className="size-3.5" aria-hidden="true" />
                    <span>اختيار صورة (PNG/JPEG)</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={(e) => setManualImage(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Report Type Pills */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-foreground">نوع البلاغ</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {REPORT_TYPES.map((t) => {
                  const Icon = t.icon;
                  const active = reportType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setReportType(t.id)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary bg-primary/5 text-primary font-semibold'
                          : 'border-border bg-card text-muted-foreground hover:bg-muted/50',
                      )}
                    >
                      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subject */}
            <div className="space-y-1.5">
              <label htmlFor="report-subject" className="block text-xs font-semibold">
                عنوان المشكلة <span className="text-rose-600">*</span>
              </label>
              <input
                id="report-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={120}
                placeholder="مثال: تعذّر حفظ النقاط أو تداخل في جدول التلاميذ"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="report-description" className="font-semibold">
                  وصف المشكلة <span className="text-rose-600">*</span>
                </label>
                <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                  {description.length} / 5000
                </span>
              </div>
              <textarea
                id="report-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={5000}
                rows={4}
                placeholder="اشرح باختصار ما حدث وما الخطوات التي كنت تقوم بها عند ظهور المشكلة…"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {/* Technical Notice */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/25 px-3 py-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>تُرسل التفاصيل التقنية للصفحة تلقائيًا مع البلاغ</span>
              </span>
              <span className="font-mono" dir="ltr">
                {snapshot.app.version ? `v${snapshot.app.version} · ` : ''}
                {snapshot.context.route ?? '/'}
              </span>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3">
              <span className="text-[11px] text-muted-foreground">
                <span className="text-rose-600">*</span> الحقول المطلوبة لإرسال البلاغ
              </span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                  إلغاء
                </Button>
                <Button type="submit" disabled={submitting} className="gap-1.5">
                  <Send className="size-3.5" aria-hidden="true" />
                  <span>{submitting ? 'جاري الإرسال…' : 'إرسال البلاغ'}</span>
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {previewUrl && (
        <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
          <DialogContent className="max-w-4xl">
            <DialogTitle>معاينة لقطة الشاشة</DialogTitle>
            <img
              src={previewUrl}
              alt="لقطة الشاشة مكبّرة"
              className="max-h-[80vh] w-full object-contain"
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
