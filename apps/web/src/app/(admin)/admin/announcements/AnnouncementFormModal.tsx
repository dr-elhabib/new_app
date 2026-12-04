'use client';

import {
  type AdminAnnouncementView,
  type AnnouncementCreateRequest,
  AnnouncementKind,
  AnnouncementTargetPlan,
  announcementCreateSchema,
} from '@oriachad/shared';
import { Bug, Eye, Megaphone, PencilLine, Rocket, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AnnouncementCardContent } from '@/components/announcements/AnnouncementPopup';
import {
  ANNOUNCEMENT_KIND_META,
  ANNOUNCEMENT_PLAN_LABELS,
} from '@/components/announcements/announcement-meta';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { announcementsService } from '@/services/announcements.service';

interface FormState {
  titleAr: string;
  bodyMd: string;
  kind: AnnouncementKind;
  versionTag: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  targetPlan: AnnouncementTargetPlan;
  priority: number;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
}

const KIND_OPTIONS: { value: AnnouncementKind; icon: typeof Megaphone }[] = [
  { value: AnnouncementKind.FEATURE, icon: Sparkles },
  { value: AnnouncementKind.VERSION, icon: Rocket },
  { value: AnnouncementKind.BUGFIX, icon: Bug },
  { value: AnnouncementKind.AD, icon: Megaphone },
];

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 16);
}

function toIsoOrNull(local: string): string | null {
  if (!local.trim()) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function initialFormState(item: AdminAnnouncementView | null): FormState {
  if (!item) {
    return {
      titleAr: '',
      bodyMd: '',
      kind: AnnouncementKind.FEATURE,
      versionTag: '',
      imageUrl: '',
      ctaLabel: '',
      ctaHref: '',
      targetPlan: AnnouncementTargetPlan.ALL,
      priority: 0,
      isActive: true,
      startsAt: '',
      endsAt: '',
    };
  }
  return {
    titleAr: item.titleAr,
    bodyMd: item.bodyMd,
    kind: item.kind,
    versionTag: item.versionTag ?? '',
    imageUrl: item.imageUrl ?? '',
    ctaLabel: item.ctaLabel ?? '',
    ctaHref: item.ctaHref ?? '',
    targetPlan: item.targetPlan,
    priority: item.priority,
    isActive: item.isActive,
    startsAt: toDatetimeLocalValue(item.startsAt),
    endsAt: toDatetimeLocalValue(item.endsAt),
  };
}

export function AnnouncementFormModal({
  open,
  onClose,
  announcement,
  onSuccess,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  announcement: AdminAnnouncementView | null;
  onSuccess: () => void;
  onError: (message: string) => void;
}) {
  const [form, setForm] = useState<FormState>(() => initialFormState(announcement));
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initialFormState(announcement));
      setTab('edit');
      setValidationError(null);
    }
  }, [open, announcement]);

  const payload: AnnouncementCreateRequest = {
    titleAr: form.titleAr,
    bodyMd: form.bodyMd,
    kind: form.kind,
    versionTag: form.versionTag.trim() || null,
    imageUrl: form.imageUrl.trim() || null,
    ctaLabel: form.ctaLabel.trim() || null,
    ctaHref: form.ctaHref.trim() || null,
    targetPlan: form.targetPlan,
    priority: Number.isFinite(form.priority) ? form.priority : 0,
    isActive: form.isActive,
    startsAt: toIsoOrNull(form.startsAt),
    endsAt: toIsoOrNull(form.endsAt),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = announcementCreateSchema.safeParse(payload);
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'يرجى التحقق من الحقول المدخلة.');
      return;
    }

    setValidationError(null);
    setSaving(true);
    try {
      if (announcement) {
        await announcementsService.adminUpdate(announcement.id, payload);
      } else {
        await announcementsService.adminCreate(payload);
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'تعذّر حفظ الإعلان.';
      setValidationError(msg);
      onError(msg);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full h-9 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent side="center" className="max-w-7xl w-[96vw] h-[92vh] max-h-[92vh] p-0 overflow-hidden rounded-2xl shadow-2xl border-border/80">
        <div dir="rtl" className="flex flex-col h-full">
          <div className="px-6 py-4 border-b border-border/80 bg-muted/25 flex flex-wrap items-center justify-between gap-3 pe-12 shrink-0">
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                {announcement ? 'تعديل الإعلان / التحديث' : 'إنشاء إعلان أو تحديث جديد'}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                سيظهر هذا التنبيه للمستشارين عند دخولهم حتى يضغطوا على «قرأت هذا».
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex lg:hidden items-center gap-1 rounded-xl bg-muted/80 p-1">
                <button
                  type="button"
                  onClick={() => setTab('edit')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    tab === 'edit'
                      ? 'bg-background text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <PencilLine className="size-3.5" aria-hidden="true" />
                  <span>تحرير</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    tab === 'preview'
                      ? 'bg-background text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  <span>معاينة</span>
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl"
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                form="announcement-form"
                size="sm"
                disabled={saving}
                className="rounded-xl px-5"
              >
                {saving ? 'جارٍ الحفظ…' : 'حفظ'}
              </Button>
            </div>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            <form
              id="announcement-form"
              onSubmit={handleSubmit}
              className={`lg:col-span-7 min-h-0 overflow-y-auto px-6 py-5 space-y-5 ${
                tab === 'preview' ? 'hidden lg:block' : ''
              }`}
            >
              {validationError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
                >
                  {validationError}
                </p>
              )}

              <div>
                <span className="block text-xs font-semibold text-foreground mb-2">نوع الرسالة</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {KIND_OPTIONS.map(({ value, icon: Icon }) => {
                    const meta = ANNOUNCEMENT_KIND_META[value];
                    const selected = form.kind === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setForm({ ...form, kind: value })}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          selected
                            ? `${meta.badgeClass} ring-2 ring-primary/25 shadow-2xs`
                            : 'border-border bg-background text-muted-foreground hover:bg-muted/40'
                        }`}
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                        <span>{meta.labelAr}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-border/70 bg-muted/15 p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="ann-title" className="block text-xs font-semibold text-foreground mb-1">
                      العنوان *
                    </label>
                    <input
                      id="ann-title"
                      type="text"
                      required
                      value={form.titleAr}
                      onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                      placeholder="مثال: إطلاق ميزة تصدير التقارير"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ann-version" className="block text-xs font-semibold text-foreground mb-1">
                      رقم الإصدار (اختياري)
                    </label>
                    <input
                      id="ann-version"
                      type="text"
                      dir="ltr"
                      value={form.versionTag}
                      onChange={(e) => setForm({ ...form, versionTag: e.target.value })}
                      placeholder="v2.4.0"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ann-body" className="block text-xs font-semibold text-foreground mb-1">
                    المحتوى (يدعم Markdown) *
                  </label>
                  <textarea
                    id="ann-body"
                    required
                    rows={4}
                    value={form.bodyMd}
                    onChange={(e) => setForm({ ...form, bodyMd: e.target.value })}
                    placeholder="- إضافة ميزة جديدة&#10;- إصلاح مشكلة التصدير"
                    className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-border/70 bg-muted/15 p-4">
                <div>
                  <label htmlFor="ann-image" className="block text-xs font-semibold text-foreground mb-1">
                    رابط الصورة / البانر (اختياري)
                  </label>
                  <input
                    id="ann-image"
                    type="text"
                    dir="ltr"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://... أو /images/banner.png"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ann-cta-label" className="block text-xs font-semibold text-foreground mb-1">
                      نص زر الإجراء (اختياري)
                    </label>
                    <input
                      id="ann-cta-label"
                      type="text"
                      value={form.ctaLabel}
                      onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                      placeholder="جرّب الميزة الآن"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="ann-cta-href" className="block text-xs font-semibold text-foreground mb-1">
                      رابط الزر (اختياري)
                    </label>
                    <input
                      id="ann-cta-href"
                      type="text"
                      dir="ltr"
                      value={form.ctaHref}
                      onChange={(e) => setForm({ ...form, ctaHref: e.target.value })}
                      placeholder="/casework/interviews"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-border/70 bg-muted/15 p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ann-plan" className="block text-xs font-semibold text-foreground mb-1">
                      الفئة المستهدفة
                    </label>
                    <select
                      id="ann-plan"
                      value={form.targetPlan}
                      onChange={(e) =>
                        setForm({ ...form, targetPlan: e.target.value as AnnouncementTargetPlan })
                      }
                      className={inputClass}
                    >
                      {Object.entries(ANNOUNCEMENT_PLAN_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ann-priority" className="block text-xs font-semibold text-foreground mb-1">
                      الأولوية (الأعلى يظهر أولاً)
                    </label>
                    <input
                      id="ann-priority"
                      type="number"
                      min={0}
                      max={1000}
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: Number(e.target.value) || 0 })}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ann-starts" className="block text-xs font-semibold text-foreground mb-1">
                      يبدأ في (اختياري)
                    </label>
                    <input
                      id="ann-starts"
                      type="datetime-local"
                      dir="ltr"
                      value={form.startsAt}
                      onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="ann-ends" className="block text-xs font-semibold text-foreground mb-1">
                      ينتهي في (اختياري)
                    </label>
                    <input
                      id="ann-ends"
                      type="datetime-local"
                      dir="ltr"
                      value={form.endsAt}
                      onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="rounded border-input size-4"
                  />
                  <span>مفعّل (يظهر للمستخدمين ضمن الفترة المحددة)</span>
                </label>
              </div>

            </form>

            <div
              className={`lg:col-span-5 border-t lg:border-t-0 lg:border-s border-border/80 bg-muted/25 p-5 overflow-y-auto ${
                tab === 'edit' ? 'hidden lg:block' : ''
              }`}
            >
              <div className="text-xs font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
                <Eye className="size-3.5" aria-hidden="true" />
                <span>معاينة مباشرة</span>
              </div>
              <div className="rounded-2xl border border-border/80 overflow-hidden shadow-md bg-card">
                <AnnouncementCardContent
                  announcement={{
                    titleAr: form.titleAr || 'عنوان الإعلان',
                    bodyMd: form.bodyMd || 'نص الإعلان يظهر هنا…',
                    kind: form.kind,
                    versionTag: form.versionTag.trim() || null,
                    imageUrl: form.imageUrl.trim() || null,
                    ctaLabel: form.ctaLabel.trim() || null,
                    ctaHref: form.ctaHref.trim() || null,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
