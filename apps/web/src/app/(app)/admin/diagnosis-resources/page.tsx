'use client';

import { useCallback, useEffect, useState } from 'react';
import { BookOpen, FileText, Compass, ClipboardCheck, Plus, Trash2, Edit } from 'lucide-react';
import type {
  DirectionShedDto,
  RequiredProcedureDto,
  SupportCounselorDto,
  SupportStudentDto,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
import { OdooBreadcrumb, OdooGroup, OdooSeparator, OdooSettingsPage, type OdooSettingsSection } from '@/components/odoo/layout';
import { OdooEmptyState, OdooInput, OdooUrl } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';

type ResourceType = 'support-students' | 'support-counselors' | 'required-procedures' | 'direction-sheds';

interface BaseResource {
  id: number;
  nameAr: string;
  url?: string | null;
  fileName?: string | null;
  fileType?: string | null;
}

export default function AdminDiagnosisResourcesPage() {
  const [activeTab, setActiveTab] = useState<ResourceType>('support-students');

  // Resource lists
  const [supportStudents, setSupportStudents] = useState<SupportStudentDto[]>([]);
  const [supportCounselors, setSupportCounselors] = useState<SupportCounselorDto[]>([]);
  const [requiredProcedures, setRequiredProcedures] = useState<RequiredProcedureDto[]>([]);
  const [directionSheds, setDirectionSheds] = useState<DirectionShedDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<BaseResource | null>(null);
  const [modalType, setModalType] = useState<ResourceType>('support-students');
  const [nameAr, setNameAr] = useState('');
  const [url, setUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [saving, setSaving] = useState(false);

  // Archive Confirm State
  const [archiveTarget, setArchiveTarget] = useState<{ type: ResourceType; id: number } | null>(null);

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      apiFetch<SupportStudentDto[]>('/admin/support-students'),
      apiFetch<SupportCounselorDto[]>('/admin/support-counselors'),
      apiFetch<RequiredProcedureDto[]>('/admin/required-procedures'),
      apiFetch<DirectionShedDto[]>('/admin/direction-sheds'),
    ])
      .then(([ss, sc, rp, ds]) => {
        setSupportStudents(ss);
        setSupportCounselors(sc);
        setRequiredProcedures(rp);
        setDirectionSheds(ds);
      })
      .catch((err: unknown) => {
        toast({
          title: err instanceof Error ? err.message : 'فشل تحميل موارد التشخيص.',
          variant: 'destructive',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAddModal = (type: ResourceType) => {
    setModalType(type);
    setEditingResource(null);
    setNameAr('');
    setUrl('');
    setFileName('');
    setFileType('');
    setModalOpen(true);
  };

  const openEditModal = (type: ResourceType, res: BaseResource) => {
    setModalType(type);
    setEditingResource(res);
    setNameAr(res.nameAr);
    setUrl(res.url ?? '');
    setFileName(res.fileName ?? '');
    setFileType(res.fileType ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) return;

    setSaving(true);
    try {
      const isSupport = modalType === 'support-students' || modalType === 'support-counselors';
      const payload: Record<string, unknown> = {
        nameAr: nameAr.trim(),
      };
      if (isSupport) {
        payload.url = url.trim() || undefined;
        payload.fileName = fileName.trim() || undefined;
        payload.fileType = fileType.trim() || undefined;
      }

      if (editingResource) {
        await apiFetch(`/admin/${modalType}/${editingResource.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast({ title: 'تم تعديل المورد بنجاح.' });
      } else {
        await apiFetch(`/admin/${modalType}`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast({ title: 'تم إنشاء المورد بنجاح.' });
      }

      setModalOpen(false);
      loadAll();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل حفظ المورد.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await apiFetch(`/admin/${archiveTarget.type}/${archiveTarget.id}/archive`, {
        method: 'POST',
      });
      toast({ title: 'تمت أرشفة المورد بنجاح.' });
      setArchiveTarget(null);
      loadAll();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة المورد.',
        variant: 'destructive',
      });
    }
  };

  const renderResourceList = (type: ResourceType, items: BaseResource[], isSupport: boolean) => (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <span className="text-sm text-muted-foreground">{items.length} عنصر</span>
        <button
          type="button"
          onClick={() => openAddModal(type)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>إضافة مورد</span>
        </button>
      </div>

      {items.length === 0 ? (
        <OdooEmptyState
          title="لا توجد عناصر مسجلة"
          description="لم تتم إضافة أي موارد من هذا النوع بعد."
        />
      ) : (
        <div className="divide-y divide-border border border-border rounded-xl overflow-hidden bg-card">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3.5 flex items-center justify-between hover:bg-muted/30 transition-colors gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <p className="font-semibold text-sm text-foreground truncate">{item.nameAr}</p>
                {isSupport && (item.url || item.fileName) && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {item.fileName && <span>الملف: {item.fileName}</span>}
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline"
                      >
                        معاينة الرابط
                      </a>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(type, item)}
                  className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  title="تعديل"
                >
                  <Edit className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveTarget({ type, id: item.id })}
                  className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                  title="أرشفة"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const sections: OdooSettingsSection[] = [
    {
      id: 'support-students',
      title: `دعامات التلميذ (${supportStudents.length})`,
      icon: <BookOpen className="h-4 w-4" />,
      content: renderResourceList('support-students', supportStudents, true),
    },
    {
      id: 'support-counselors',
      title: `دعامات المستشار (${supportCounselors.length})`,
      icon: <FileText className="h-4 w-4" />,
      content: renderResourceList('support-counselors', supportCounselors, true),
    },
    {
      id: 'required-procedures',
      title: `الإجراءات المطلوبة (${requiredProcedures.length})`,
      icon: <ClipboardCheck className="h-4 w-4" />,
      content: renderResourceList('required-procedures', requiredProcedures, false),
    },
    {
      id: 'direction-sheds',
      title: `التوجيهات (${directionSheds.length})`,
      icon: <Compass className="h-4 w-4" />,
      content: renderResourceList('direction-sheds', directionSheds, false),
    },
  ];

  return (
    <div className="space-y-6">
      <OdooBreadcrumb
        items={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'موارد التشخيص والدعم' },
        ]}
      />

      <div className="px-1 space-y-1">
        <h1 className="text-2xl font-bold text-foreground">موارد التشخيص والدعم</h1>
        <p className="text-sm text-muted-foreground">
          إدارة الأدلة والمستندات والإجراءات والتوجيهات الملحقة بالتشخيصات التربوية والنفسية.
        </p>
      </div>

      <OdooSettingsPage sections={sections} searchable={false} />

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">
                {editingResource ? 'تعديل مورد' : 'إضافة مورد جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
              <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
                <OdooGroup title="بيانات المورد" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">اسم المورد</label>
                    <OdooInput
                      type="text"
                      required
                      value={nameAr}
                      onChange={(e) => setNameAr(e.target.value)}
                      onClear={() => setNameAr('')}
                      placeholder="مثال: بطاقة التنظيم الذاتي للتلميذ"
                    />
                  </div>
                </OdooGroup>

                {(modalType === 'support-students' || modalType === 'support-counselors') && (
                  <>
                    <OdooSeparator />
                    <OdooGroup title="الملف والوثيقة المرفقة (اختياري)" colSpan={2}>
                      <div className="space-y-1.5 col-span-full">
                        <label className="text-xs font-semibold text-foreground">رابط الملف / الوثيقة</label>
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

              <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {saving ? 'جاري الحفظ…' : 'حفظ المورد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Confirm Dialog */}
      <OdooConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        variant="danger"
        title="أرشفة المورد"
        description="هل أنت متأكد من رغبتك في أرشفة هذا المورد؟"
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchive}
      />
    </div>
  );
}
