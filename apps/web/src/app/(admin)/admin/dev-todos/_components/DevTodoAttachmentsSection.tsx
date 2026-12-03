'use client';

import type { DevTodoAttachmentView } from '@oriachad/shared';
import {
  Download,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { devTodosService } from '@/services/dev-todos.service';
import { formatAttachmentSize } from './dev-todo-stages';

function AttachmentIcon({ mime }: { mime: string }) {
  if (mime.startsWith('image/')) {
    return <FileImage className="size-4 text-violet-600 shrink-0" aria-hidden="true" />;
  }
  if (mime.includes('spreadsheet') || mime.includes('excel')) {
    return <FileSpreadsheet className="size-4 text-emerald-600 shrink-0" aria-hidden="true" />;
  }
  return <FileText className="size-4 text-sky-600 shrink-0" aria-hidden="true" />;
}

export interface DevTodoAttachmentsSectionProps {
  todoId: number;
  attachments: DevTodoAttachmentView[];
  onUpdated: (detail: Awaited<ReturnType<typeof devTodosService.addAttachment>>) => void;
  onError: (message: string) => void;
}

/** Attachments upload, list, and inline preview modal card for the dev-todo detail page. */
export function DevTodoAttachmentsSection({
  todoId,
  attachments,
  onUpdated,
  onError,
}: DevTodoAttachmentsSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<DevTodoAttachmentView | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    try {
      const updated = await devTodosService.addAttachment(todoId, file);
      onUpdated(updated);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'تعذر رفع الملف المرفق.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (attachmentId: number) => {
    setDeletingId(attachmentId);
    try {
      const updated = await devTodosService.removeAttachment(todoId, attachmentId);
      onUpdated(updated);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'تعذر حذف المرفق.');
    } finally {
      setDeletingId(null);
    }
  };

  const previewUrl = previewAttachment
    ? devTodosService.attachmentDownloadUrl(todoId, previewAttachment.id, true)
    : null;
  const previewDownloadUrl = previewAttachment
    ? devTodosService.attachmentDownloadUrl(todoId, previewAttachment.id, false)
    : null;

  return (
    <>
      <section
        aria-label="المرفقات"
        className="rounded-2xl border border-slate-200/90 bg-white p-5 flex flex-col justify-between gap-3"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Paperclip className="size-4 text-slate-500" aria-hidden="true" />
              <h3 className="text-xs font-bold text-slate-800">المرفقات</h3>
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 tabular-nums">
                {attachments.length}
              </span>
            </div>

            <div>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls"
                aria-label="إرفاق ملف"
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="h-8 gap-1.5 rounded-xl text-xs"
              >
                <Upload className="size-3.5" aria-hidden="true" />
                <span>{uploading ? 'جاري الرفع…' : 'إرفاق ملف'}</span>
              </Button>
            </div>
          </div>

          {attachments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-6 text-center space-y-1">
              <p className="text-xs font-semibold text-slate-500">لا توجد مرفقات لهذا العنصر</p>
              <p className="text-[11px] text-slate-400">
                أرفق لقطات شاشة أو مستندات مساعدة لتوضيح المهمة
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {attachments.map((att) => {
                const canPreviewInline =
                  att.mime.startsWith('image/') || att.mime === 'application/pdf';
                const downloadUrl = devTodosService.attachmentDownloadUrl(todoId, att.id, false);

                return (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/40 p-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 border border-violet-100">
                        <AttachmentIcon mime={att.mime} />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-semibold text-slate-800 truncate">
                          {att.originalName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatAttachmentSize(att.sizeBytes)}
                          {att.uploadedByName ? ` • ${att.uploadedByName}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {canPreviewInline && (
                        <button
                          type="button"
                          onClick={() => setPreviewAttachment(att)}
                          aria-label={`معاينة ${att.originalName}`}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <a
                        href={downloadUrl}
                        download={att.originalName}
                        aria-label={`تنزيل ${att.originalName}`}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        disabled={deletingId === att.id}
                        onClick={() => void handleDelete(att.id)}
                        aria-label={`حذف ${att.originalName}`}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-red-600 hover:bg-red-50 hover:border-red-200 disabled:opacity-50 transition-colors"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="text-[11px] text-slate-400">
          الصيغ المدعومة: PDF, PNG, JPG, XLSX
        </p>
      </section>

      <Dialog
        open={previewAttachment !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewAttachment(null);
        }}
      >
        <DialogContent className="sm:max-w-xl" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-900">
              {previewAttachment?.originalName}
            </DialogTitle>
          </DialogHeader>

          {previewAttachment && previewUrl && (
            <div className="rounded-xl border border-slate-200 bg-sky-50/40 p-4 flex items-center justify-center min-h-[220px]">
              {previewAttachment.mime.startsWith('image/') ? (
                <img
                  src={previewUrl}
                  alt={previewAttachment.originalName}
                  className="max-h-[60vh] w-auto rounded-lg object-contain"
                />
              ) : (
                <iframe
                  src={previewUrl}
                  title={previewAttachment.originalName}
                  className="h-[60vh] w-full rounded-lg border border-slate-200 bg-white"
                />
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:justify-start">
            {previewDownloadUrl && previewAttachment && (
              <Button asChild size="sm" className="rounded-xl">
                <a href={previewDownloadUrl} download={previewAttachment.originalName}>
                  تحميل
                </a>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewAttachment(null)}
              className="rounded-xl"
            >
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
