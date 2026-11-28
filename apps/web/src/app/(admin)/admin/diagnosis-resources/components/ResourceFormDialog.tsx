'use client';

import { useEffect, useState } from 'react';
import { Check, Layers, Pencil, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooInput, OdooUrl } from '@/components/odoo/inputs';
import {
  categoryFromSegment,
  diagnosisResourcesService,
  type ResourceSegment,
} from '@/services/diagnosis-resources.service';

export type ResourceType = ResourceSegment | 'diagnosis-categories';

export interface BaseResource {
  id: number;
  nameAr: string;
  description?: string | null;
  url?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  adviserId?: number | null;
  isPublished?: boolean;
}

export const RESOURCE_TITLES: Record<ResourceType, string> = {
  'support-students': 'دعامة تلميذ',
  'support-counselors': 'دعامة مستشار',
  'required-procedures': 'إجراء مطلوب',
  'direction-sheds': 'توجيه تربوي',
  'diagnosis-categories': 'فئة تشخيص',
};

export interface ResourceFormDialogProps {
  open: boolean;
  onClose: () => void;
  resourceType: ResourceType;
  editingResource: BaseResource | null;
  onSuccess: () => void;
}

/** Self-contained add/edit dialog for diagnosis resources and categories. */
export function ResourceFormDialog({
  open,
  onClose,
  resourceType,
  editingResource,
  onSuccess,
}: ResourceFormDialogProps) {
  const [nameAr, setNameAr] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(editingResource);
  const isCategory = resourceType === 'diagnosis-categories';
  const isSupport =
    resourceType === 'support-students' || resourceType === 'support-counselors';

  useEffect(() => {
    if (!open) return;
    setNameAr(editingResource?.nameAr ?? '');
    setDescription(editingResource?.description ?? '');
    setUrl(editingResource?.url ?? '');
    setFileName(editingResource?.fileName ?? '');
    setFileType(editingResource?.fileType ?? '');
  }, [open, editingResource]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) return;

    setSaving(true);
    try {
      if (isCategory) {
        const catPayload = {
          nameAr: nameAr.trim(),
          description: description.trim() || null,
        };
        if (editingResource) {
          await diagnosisResourcesService.updateCategory(editingResource.id, catPayload);
          toast({ title: 'تم تعديل الفئة بنجاح.' });
        } else {
          await diagnosisResourcesService.createCategory(catPayload);
          toast({ title: 'تم إنشاء الفئة بنجاح.' });
        }
      } else {
        // Supports are files (url, name, type); procedures and directions are named only.
        const payload = isSupport
          ? {
              nameAr: nameAr.trim(),
              url: url.trim() || undefined,
              fileName: fileName.trim() || undefined,
              fileType: fileType.trim() || undefined,
            }
          : { nameAr: nameAr.trim() };
        const category = categoryFromSegment(resourceType);

        if (editingResource) {
          await diagnosisResourcesService.update(category, editingResource.id, payload);
          toast({ title: 'تم تعديل المورد بنجاح.' });
        } else {
          await diagnosisResourcesService.create(category, payload);
          toast({ title: 'تم إنشاء المورد بنجاح.' });
        }
      }

      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل حفظ المورد.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden text-start [&>button]:hidden">
        <DialogHeader className="px-6 py-4 border-b border-slate-100 bg-slate-50/80 flex-row items-center justify-between space-y-0 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              {isEditing ? (
                <Pencil className="size-4" aria-hidden="true" />
              ) : (
                <Layers className="size-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 text-start">
              <DialogTitle className="text-base sm:text-lg font-bold text-slate-900">
                {isEditing
                  ? `تعديل ${RESOURCE_TITLES[resourceType]}`
                  : `إضافة ${RESOURCE_TITLES[resourceType]} جديدة`}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                إدارة الموارد والدعامات الملحقة بالتشخيصات التربوية والنفسية.
              </DialogDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0 bg-white">
          <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1 min-h-0">
            <OdooGroup title="بيانات المورد الأساسية" colSpan={1}>
              <div className="space-y-1.5 col-span-full">
                <label className="text-xs font-semibold text-foreground">
                  {isCategory ? 'اسم الفئة' : 'اسم المورد'}{' '}
                  <span className="text-destructive">*</span>
                </label>
                <OdooInput
                  type="text"
                  required
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  onClear={() => setNameAr('')}
                  placeholder={
                    isCategory ? 'مثال: صعوبات التعلم' : 'مثال: بطاقة التنظيم الذاتي للتلميذ'
                  }
                />
              </div>
              {isCategory && (
                <div className="space-y-1.5 col-span-full">
                  <label className="text-xs font-semibold text-foreground">الوصف (اختياري)</label>
                  <OdooInput
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    onClear={() => setDescription('')}
                    placeholder="وصف مختصر للفئة…"
                  />
                </div>
              )}
            </OdooGroup>

            {isSupport && (
              <>
                <OdooSeparator />
                <OdooGroup title="الملف والوثيقة المرفقة (اختياري)" colSpan={2}>
                  <div className="space-y-1.5 col-span-full">
                    <label className="text-xs font-semibold text-foreground">
                      رابط الملف / الوثيقة
                    </label>
                    <OdooUrl
                      value={url}
                      onChange={setUrl}
                      placeholder="https://example.com/guide.pdf"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">اسم الملف</label>
                    <OdooInput
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      onClear={() => setFileName('')}
                      placeholder="guide.pdf"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">نوع الملف</label>
                    <OdooInput
                      type="text"
                      value={fileType}
                      onChange={(e) => setFileType(e.target.value)}
                      onClear={() => setFileType('')}
                      placeholder="PDF"
                    />
                  </div>
                </OdooGroup>
              </>
            )}
          </div>

          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-slate-500 text-center sm:text-start">
              الموارد المضافة تكون متاحة للربط بالتشخيصات الرسمية والخاصة.
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving || !nameAr.trim()}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-45 transition-colors shadow-xs"
              >
                <Check className="size-3.5" aria-hidden="true" />
                <span>{saving ? 'جاري الحفظ…' : isEditing ? 'حفظ التعديلات' : 'إنشاء المورد'}</span>
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
