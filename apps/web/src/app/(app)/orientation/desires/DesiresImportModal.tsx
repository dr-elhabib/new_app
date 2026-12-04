'use client';

import { useState } from 'react';
import { FileKind, type ImportReport } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { filesService } from '@/services/files.service';
import { importsService } from '@/services/imports.service';

interface DesiresImportModalProps {
  open: boolean;
  classId: number;
  classCode: string;
  onClose: () => void;
  onSuccess: () => void;
}

const ISSUE_LABELS: Record<string, string> = {
  STUDENT_NOT_FOUND: 'التلميذ غير موجود في هذا القسم',
  AMBIGUOUS_STUDENT: 'تطابق اسم أكثر من تلميذ — أضف تاريخ الميلاد',
  DUPLICATE_STUDENT: 'تلميذ مكرر في الملف',
  UNKNOWN_OPTION: 'خيار غير معروف أو غير مسموح به لهذا القسم',
  DUPLICATE_OPTION: 'تكرار نفس الرغبة للتلميذ',
  DUPLICATE_RANK: 'تكرار نفس الترتيب',
  NON_CONTIGUOUS_RANKS: 'الترتيب غير متسلسل (يجب أن يبدأ من 1 دون فجوات)',
  DISALLOWED_OPTION: 'خيار غير مسموح به لهذا القسم',
};

export function DesiresImportModal({
  open,
  classId,
  classCode,
  onClose,
  onSuccess,
}: DesiresImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [checking, setChecking] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setFile(null);
    setReport(null);
    setError(null);
    onClose();
  };

  const handleCheck = async () => {
    if (!file) return;
    setChecking(true);
    setError(null);
    setReport(null);
    try {
      const uploaded = await filesService.upload(file, FileKind.SPREADSHEET);
      const res = await importsService.check('DESIRES', {
        fileId: uploaded.id,
        options: { classId },
      });
      setReport(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر فحص ملف الرغبات.');
    } finally {
      setChecking(false);
    }
  };

  const handleCommit = async () => {
    if (!report) return;
    setCommitting(true);
    setError(null);
    try {
      await importsService.commit('DESIRES', {
        fileId: report.fileId,
        options: { classId },
      });
      handleClose();
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر اعتماد استيراد الرغبات.');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="desires-import-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="desires-import-title" className="text-lg font-bold text-slate-900">
            استيراد رغبات القسم ({classCode})
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            إغلاق
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="desires-file-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              اختر ملف Excel (.xlsx / .xls)
            </label>
            <input
              id="desires-file-input"
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setReport(null);
                setError(null);
              }}
              className="block w-full rounded-lg border border-slate-300 p-2 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {report && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="flex items-center justify-between font-medium">
                <span>الصفوف الصالحة: {report.validRows} / {report.totalRows}</span>
                <span className={report.canCommit ? 'text-emerald-700' : 'text-amber-700'}>
                  {report.canCommit ? 'جاهز للاعتماد' : 'يحتوي على ملاحظات'}
                </span>
              </div>
              {report.issues.length > 0 && (
                <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-red-700">
                  {report.issues.map((issue, i) => (
                    <li key={`${issue.row}-${issue.code}-${i}`}>
                      الصف {issue.row}: {ISSUE_LABELS[issue.code] ?? issue.code}
                      {issue.value ? ` (${issue.value})` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              إلغاء
            </Button>
            {!report ? (
              <Button type="button" onClick={handleCheck} disabled={!file || checking}>
                {checking ? 'جارٍ الفحص...' : 'فحص الملف'}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleCommit}
                disabled={!report.canCommit || committing}
              >
                {committing ? 'جارٍ الاستيراد...' : 'اعتماد الاستيراد'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
