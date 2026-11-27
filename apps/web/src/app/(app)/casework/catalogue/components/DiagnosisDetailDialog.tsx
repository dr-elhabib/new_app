'use client';

import { useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import type { DiagnosisView, MergedSupportItem } from '@oriachad/shared';
import { OdooGroup } from '@/components/odoo/layout';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supportsService } from '@/services/supports.service';

export interface DiagnosisDetailDialogProps {
  diagnosis: DiagnosisView | null;
  onClose: () => void;
  onAddSupport: () => void;
  onSuggested: () => void;
  onError?: (message: string) => void;
}

export function DiagnosisDetailDialog({
  diagnosis,
  onClose,
  onAddSupport,
  onSuggested,
  onError,
}: DiagnosisDetailDialogProps) {
  const [suggestingId, setSuggestingId] = useState<number | null>(null);

  const handleSuggest = async (supportId: number) => {
    setSuggestingId(supportId);
    try {
      await supportsService.suggest(supportId);
      onSuggested();
    } catch (err: unknown) {
      onError?.(err instanceof Error ? err.message : 'فشل إرسال المقترح.');
    } finally {
      setSuggestingId(null);
    }
  };

  return (
    <Dialog open={diagnosis !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[95vw] sm:max-w-3xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
        {diagnosis && (
          <>
            <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20 shrink-0">
              <div className="pe-6 space-y-1.5">
                <span className="inline-block text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                  {diagnosis.categoryAr}
                </span>
                <DialogTitle className="text-xl font-bold text-foreground">
                  {diagnosis.titleAr}
                </DialogTitle>
              </div>
            </DialogHeader>

            <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1 min-h-0">
              {diagnosis.descriptionAr && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">الوصف التشخيصي:</h4>
                  <p className="text-sm bg-muted/40 p-3 rounded-xl leading-relaxed">
                    {diagnosis.descriptionAr}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                    <span>أساليب وإجراءات الدعم التربوي المتاحة:</span>
                  </h4>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={onAddSupport}
                    className="h-8 text-xs gap-1 bg-primary/10 text-primary hover:bg-primary/20"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إضافة دعم خاص بي</span>
                  </Button>
                </div>

                {diagnosis.supports.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3 text-center rounded-xl border border-dashed border-border">
                    لا توجد أساليب دعم مسجلة لهذا التشخيص بعد.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {diagnosis.supports.map((sup: MergedSupportItem) => (
                      <div
                        key={sup.key}
                        className={`p-3 rounded-xl border text-sm space-y-1 ${
                          sup.origin === 'MINE'
                            ? 'border-primary/40 bg-primary/5'
                            : 'border-border bg-card'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{sup.titleAr}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            {sup.origin === 'MINE' ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary text-primary-foreground font-semibold">
                                خاص بي
                              </span>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                رسمي
                              </span>
                            )}

                            {sup.origin === 'MINE' && sup.id && (
                              <>
                                {sup.suggestionStatus === 'PENDING' ? (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-800 border border-amber-500/20">
                                    قيد مراجعة الإدارة
                                  </span>
                                ) : sup.suggestionStatus === 'ACCEPTED' ? (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-800 border border-emerald-500/20">
                                    معتمد رسمياً
                                  </span>
                                ) : sup.suggestionStatus === 'DECLINED' ? (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive border border-destructive/20">
                                    مرفوض
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={suggestingId === sup.id}
                                    onClick={() => handleSuggest(sup.id!)}
                                    className="text-[11px] text-primary hover:underline font-medium disabled:opacity-50"
                                  >
                                    {suggestingId === sup.id ? 'جاري الإرسال…' : 'اقتراح على الإدارة'}
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{sup.bodyAr}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(diagnosis.supportStudents?.length ?? 0) > 0 && (
                <OdooGroup title={`دعامات التلميذ (${diagnosis.supportStudents.length})`}>
                  <div className="space-y-1.5 col-span-2">
                    {diagnosis.supportStudents.map((ss) => (
                      <div
                        key={ss.id}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-card text-xs"
                      >
                        <span className="font-semibold text-foreground">{ss.nameAr}</span>
                        {ss.url && (
                          <a
                            href={ss.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline font-medium text-[11px]"
                          >
                            معاينة الوثيقة
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </OdooGroup>
              )}

              {(diagnosis.supportCounselors?.length ?? 0) > 0 && (
                <OdooGroup title={`دعامات المستشار (${diagnosis.supportCounselors.length})`}>
                  <div className="space-y-1.5 col-span-2">
                    {diagnosis.supportCounselors.map((sc) => (
                      <div
                        key={sc.id}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-card text-xs"
                      >
                        <span className="font-semibold text-foreground">{sc.nameAr}</span>
                        {sc.url && (
                          <a
                            href={sc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline font-medium text-[11px]"
                          >
                            معاينة الوثيقة
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </OdooGroup>
              )}

              {(diagnosis.requiredProcedures?.length ?? 0) > 0 && (
                <OdooGroup title={`الإجراءات المطلوبة (${diagnosis.requiredProcedures.length})`}>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground col-span-2">
                    {diagnosis.requiredProcedures.map((rp) => (
                      <li key={rp.id}>{rp.nameAr}</li>
                    ))}
                  </ul>
                </OdooGroup>
              )}

              {(diagnosis.directionSheds?.length ?? 0) > 0 && (
                <OdooGroup title={`التوجيهات (${diagnosis.directionSheds.length})`}>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground col-span-2">
                    {diagnosis.directionSheds.map((ds) => (
                      <li key={ds.id}>{ds.nameAr}</li>
                    ))}
                  </ul>
                </OdooGroup>
              )}

              {diagnosis.legalProcedures.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">
                    الإجراءات الإدارية والقانونية:
                  </h4>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground">
                    {diagnosis.legalProcedures.map((proc, i) => (
                      <li key={i}>{proc}</li>
                    ))}
                  </ul>
                </div>
              )}

              {diagnosis.directions.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">
                    التوجيهات والجهات الخارجية:
                  </h4>
                  <ul className="list-disc list-inside text-xs space-y-1 text-muted-foreground">
                    {diagnosis.directions.map((dir, i) => (
                      <li key={i}>{dir}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <DialogFooter className="mt-0 px-6 py-3.5 border-t border-border bg-muted/20 sm:justify-between items-center shrink-0">
              <span className="text-xs font-mono text-muted-foreground">
                الإصدار: v{diagnosis.version}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                إغلاق
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
