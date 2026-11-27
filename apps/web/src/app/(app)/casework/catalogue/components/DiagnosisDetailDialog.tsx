'use client';

import {
  ClipboardCheck,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';
import type { DiagnosisView } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface DiagnosisDetailDialogProps {
  diagnosis: DiagnosisView | null;
  onClose: () => void;
}

interface ResourceLinkItem {
  id: number;
  nameAr: string;
  url?: string | null;
}

export function DiagnosisDetailDialog({ diagnosis, onClose }: DiagnosisDetailDialogProps) {
  const linkSections: {
    title: string;
    items: ResourceLinkItem[];
    icon: React.ReactNode;
    badgeClass: string;
  }[] = diagnosis
    ? [
        {
          title: 'دعامات التلميذ',
          items: diagnosis.supportStudents ?? [],
          icon: <GraduationCap className="size-4" aria-hidden="true" />,
          badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
        },
        {
          title: 'دعامات المستشار',
          items: diagnosis.supportCounselors ?? [],
          icon: <UserRound className="size-4" aria-hidden="true" />,
          badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        },
      ]
    : [];

  const listSections: {
    title: string;
    items: { id: number; nameAr: string }[];
    icon: React.ReactNode;
    badgeClass: string;
  }[] = diagnosis
    ? [
        {
          title: 'الإجراءات المطلوبة',
          items: diagnosis.requiredProcedures ?? [],
          icon: <ClipboardCheck className="size-4" aria-hidden="true" />,
          badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        },
        {
          title: 'التوجيهات',
          items: diagnosis.directionSheds ?? [],
          icon: <Compass className="size-4" aria-hidden="true" />,
          badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        },
      ]
    : [];

  const hasAnyResources =
    linkSections.some((s) => s.items.length > 0) ||
    listSections.some((s) => s.items.length > 0);

  return (
    <Dialog open={diagnosis !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[95vw] sm:max-w-3xl p-0 overflow-hidden flex flex-col max-h-[90vh] gap-0 text-start [&>button]:hidden">
        {diagnosis && (
          <>
            <DialogHeader className="px-6 py-4 border-b border-slate-100 bg-slate-50/80 flex-row items-start justify-between gap-4 space-y-0 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <div className="size-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 mt-0.5">
                  <Stethoscope className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1.5 text-start">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center text-xs px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-semibold">
                      {diagnosis.categoryAr}
                    </span>
                    <span className="inline-flex items-center text-[11px] font-mono px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500 tabular-nums">
                      v{diagnosis.version}
                    </span>
                  </div>
                  <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                    {diagnosis.titleAr}
                  </DialogTitle>
                  <DialogDescription className="sr-only">
                    تفاصيل التشخيص والموارد والدعامات الملحقة.
                  </DialogDescription>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors shrink-0"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </DialogHeader>

            <div className="px-6 py-5 space-y-6 overflow-y-auto flex-1 min-h-0 bg-white">
              {diagnosis.descriptionAr && (
                <section className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                    <FileText className="size-3.5 text-slate-400" aria-hidden="true" />
                    <span>الوصف التشخيصي</span>
                  </h4>
                  <p className="text-sm leading-relaxed text-slate-700">
                    {diagnosis.descriptionAr}
                  </p>
                </section>
              )}

              {hasAnyResources ? (
                <section className="space-y-3">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="size-7 rounded-lg bg-slate-100 text-slate-700 inline-flex items-center justify-center">
                      <Layers className="size-4" aria-hidden="true" />
                    </span>
                    <span>الموارد والدعامات الملحقة</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {linkSections.map(
                      (section) =>
                        section.items.length > 0 && (
                          <div
                            key={section.title}
                            className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`size-7 rounded-lg border inline-flex items-center justify-center ${section.badgeClass}`}
                              >
                                {section.icon}
                              </span>
                              <h5 className="text-xs font-bold text-slate-800">
                                {section.title} ({section.items.length})
                              </h5>
                            </div>

                            <div className="space-y-1.5">
                              {section.items.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200/80 bg-white text-xs"
                                >
                                  <span className="font-semibold text-slate-800 truncate">
                                    {item.nameAr}
                                  </span>
                                  {item.url && (
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-primary hover:underline font-semibold text-[11px] shrink-0"
                                    >
                                      <span>معاينة الوثيقة</span>
                                      <ExternalLink className="size-3" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ),
                    )}

                    {listSections.map(
                      (section) =>
                        section.items.length > 0 && (
                          <div
                            key={section.title}
                            className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`size-7 rounded-lg border inline-flex items-center justify-center ${section.badgeClass}`}
                              >
                                {section.icon}
                              </span>
                              <h5 className="text-xs font-bold text-slate-800">
                                {section.title} ({section.items.length})
                              </h5>
                            </div>

                            <ul className="space-y-1.5">
                              {section.items.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex items-start gap-2 p-2 rounded-lg border border-slate-200/70 bg-white text-xs text-slate-700"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="size-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0"
                                  />
                                  <span className="leading-relaxed">{item.nameAr}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ),
                    )}
                  </div>
                </section>
              ) : (
                <div className="text-xs text-slate-500 py-6 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/40">
                  لا توجد موارد أو دعامات ملحقة لهذا التشخيص حالياً.
                </div>
              )}
            </div>

            <DialogFooter className="mt-0 px-6 py-3.5 border-t border-slate-100 bg-slate-50/60 sm:justify-between items-center shrink-0">
              <span className="text-xs font-mono text-slate-500 tabular-nums">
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
