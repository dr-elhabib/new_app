'use client';

import React, { useEffect, useState } from 'react';
import { OdooInput, OdooTextarea } from '@/components/odoo/inputs';
import { OdooGroup } from '@/components/odoo/layout';
import { supportsService } from '@/services/supports.service';

export interface SupportCreateModalProps {
  open: boolean;
  onClose: () => void;
  diagnosisId: number | null;
  onSuccess: () => void;
  onError?: (msg: string) => void;
}

export function SupportCreateModal({
  open,
  onClose,
  diagnosisId,
  onSuccess,
  onError,
}: SupportCreateModalProps) {
  const [supportTitle, setSupportTitle] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [savingSupport, setSavingSupport] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSupportTitle('');
    setSupportBody('');
  }, [open]);

  if (!open || !diagnosisId) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSupport(true);
    try {
      await supportsService.create({
        diagnosisId,
        titleAr: supportTitle,
        bodyAr: supportBody,
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      onError?.(err instanceof Error ? err.message : 'فشل حفظ إجراء الدعم.');
    } finally {
      setSavingSupport(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
        <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg font-bold text-foreground">إضافة إجراء دعم خاص بك</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              هذا الإجراء سيكون متاحاً لك فقط أثناء المقابلات الفردية والجماعية لهذا التشخيص.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors cursor-pointer"
            title="إغلاق"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
          <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 min-h-0">
            <OdooGroup title="بيانات إجراء الدعم المقترح" colSpan={1}>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">عنوان الإجراء:</label>
                <OdooInput
                  type="text"
                  required
                  placeholder="مثال: تقنية البطاقات الملونة للتنظيم الذاتي"
                  value={supportTitle}
                  onChange={(e) => setSupportTitle(e.target.value)}
                  onClear={() => setSupportTitle('')}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">تفاصيل الإجراء وكيفية تطبيقه:</label>
                <OdooTextarea
                  required
                  rows={4}
                  placeholder="شرح الإجراء والخطوات العملية..."
                  value={supportBody}
                  onChange={(e) => setSupportBody(e.target.value)}
                  onClear={() => setSupportBody('')}
                />
              </div>
            </OdooGroup>
          </div>

          <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={savingSupport}
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingSupport ? 'جاري الحفظ…' : 'حفظ الدعم'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
