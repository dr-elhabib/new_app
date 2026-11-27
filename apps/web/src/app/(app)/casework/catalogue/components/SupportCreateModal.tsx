'use client';

import React, { useEffect, useState } from 'react';
import { OdooInput, OdooTextarea } from '@/components/odoo/inputs';
import { OdooGroup } from '@/components/odoo/layout';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diagnosisId) return;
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
    <Dialog open={open && diagnosisId !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-[95vw] sm:max-w-lg p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20 shrink-0">
          <DialogTitle className="text-lg font-bold text-foreground pe-6">
            إضافة إجراء دعم خاص بك
          </DialogTitle>
          <DialogDescription className="text-xs mt-0.5">
            هذا الإجراء سيكون متاحاً لك فقط أثناء المقابلات الفردية والجماعية لهذا التشخيص.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
          <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 min-h-0">
            <OdooGroup title="بيانات إجراء الدعم المقترح" colSpan={1}>
              <div className="space-y-1.5">
                <label htmlFor="support-title-input" className="text-xs font-semibold text-foreground">
                  عنوان الإجراء:
                </label>
                <OdooInput
                  id="support-title-input"
                  type="text"
                  required
                  placeholder="مثال: تقنية البطاقات الملونة للتنظيم الذاتي"
                  value={supportTitle}
                  onChange={(e) => setSupportTitle(e.target.value)}
                  onClear={() => setSupportTitle('')}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="support-body-input" className="text-xs font-semibold text-foreground">
                  تفاصيل الإجراء وكيفية تطبيقه:
                </label>
                <OdooTextarea
                  id="support-body-input"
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

          <DialogFooter className="mt-0 px-6 py-3.5 border-t border-border bg-muted/20 shrink-0">
            <Button type="button" variant="outline" size="sm" disabled={savingSupport} onClick={onClose}>
              إلغاء
            </Button>
            <Button type="submit" size="sm" disabled={savingSupport}>
              {savingSupport ? 'جاري الحفظ…' : 'حفظ الدعم'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
