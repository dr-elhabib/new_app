'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, FileText, Compass, ClipboardCheck, Plus, Trash2, Edit } from 'lucide-react';
import type {
  DirectionShedDto,
  RequiredProcedureDto,
  SupportCounselorDto,
  SupportStudentDto,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooGroup, OdooNotebook, OdooSeparator } from '@/components/odoo/layout';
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

const RESOURCE_TITLES: Record<ResourceType, string> = {
  'support-students': 'دعامة تلميذ',
  'support-counselors': 'دعامة مستشار',
  'required-procedures': 'إجراء مطلوب',
  'direction-sheds': 'توجيه تربوي',
};

export default function AdminDiagnosisResourcesPage() {
  const [activeTab, setActiveTab] = useState<ResourceType>('support-students');
  const [search, setSearch] = useState('');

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
        setSupportStudents(Array.isArray(ss) ? ss : []);
        setSupportCounselors(Array.isArray(sc) ? sc : []);
        setRequiredProcedures(Array.isArray(rp) ? rp : []);
        setDirectionSheds(Array.isArray(ds) ? ds : []);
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

  const filterBySearch = useCallback(
    <T extends BaseResource>(list: T[]): T[] => {
      const q = search.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (item) =>
          item.nameAr.toLowerCase().includes(q) ||
          (item.fileName && item.fileName.toLowerCase().includes(q)) ||
          (item.fileType && item.fileType.toLowerCase().includes(q)),
      );
    },
    [search],
  );

  const filteredSupportStudents = useMemo(() => filterBySearch(supportStudents), [filterBySearch, supportStudents]);
  const filteredSupportCounselors = useMemo(() => filterBySearch(supportCounselors), [filterBySearch, supportCounselors]);
  const filteredRequiredProcedures = useMemo(() => filterBySearch(requiredProcedures), [filterBySearch, requiredProcedures]);
  const filteredDirectionSheds = useMemo(() => filterBySearch(directionSheds), [filterBySearch, directionSheds]);

  const renderResourceList = (type: ResourceType, items: BaseResource[], isSupport: boolean) => (
    <div className="space-y-4 pt-3">
      <div className="flex justify-between items-center pb-1">
        <span className="text-xs text-muted-foreground">
          إجمالي العناصر: <strong className="text-foreground tabular-nums">{items.length}</strong>
        </span>
        <button
          type="button"
          onClick={() => openAddModal(type)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>+ إضافة {RESOURCE_TITLES[type]}</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل الموارد…</div>
      ) : items.length === 0 ? (
        <OdooEmptyState
          title={search ? 'لا توجد عناصر تطابق بحثك' : 'لا توجد عناصر مسجلة'}
          description={search ? 'جرب البحث بكلمات أخرى.' : 'لم تتم إضافة أي موارد من هذا النوع بعد.'}
          actionLabel={`+ إضافة ${RESOURCE_TITLES[type]}`}
          onAction={() => openAddModal(type)}
        />
      ) : (
        <div className="divide-y divide-border border border-border rounded-xl overflow-hidden bg-card shadow-2xs">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors gap-3"
            >
              <div className="space-y-1 min-w-0">
                <p className="font-semibold text-sm text-foreground truncate">{item.nameAr}</p>
                {isSupport && (item.url || item.fileName) && (
                  <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                    {item.fileName && (
                      <span className="bg-muted px-2 py-0.5 rounded text-[11px] font-mono">
                        الملف: {item.fileName} {item.fileType ? `(${item.fileType})` : ''}
                      </span>
                    )}
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1 text-[11px] font-medium"
                      >
                        معاينة الرابط ↗
                      </a>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(type, item)}
                  className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors border border-transparent hover:border-border"
                  title="تعديل"
                >
                  <Edit className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveTarget({ type, id: item.id })}
                  className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors border border-transparent hover:border-destructive/20"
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

  const notebookTabs = [
    {
      id: 'support-students',
      label: `دعامات التلميذ`,
      badge: filteredSupportStudents.length,
      content: renderResourceList('support-students', filteredSupportStudents, true),
    },
    {
      id: 'support-counselors',
      label: `دعامات المستشار`,
      badge: filteredSupportCounselors.length,
      content: renderResourceList('support-counselors', filteredSupportCounselors, true),
    },
    {
      id: 'required-procedures',
      label: `الإجراءات المطلوبة`,
      badge: filteredRequiredProcedures.length,
      content: renderResourceList('required-procedures', filteredRequiredProcedures, false),
    },
    {
      id: 'direction-sheds',
      label: `التوجيهات`,
      badge: filteredDirectionSheds.length,
      content: renderResourceList('direction-sheds', filteredDirectionSheds, false),
    },
  ];

  return (
    <div className="space-y-4">
      <ControlPanel
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'موارد التشخيص والدعم' },
        ]}
        searchPlaceholder="بحث في الموارد والدعامات..."
        searchQuery={search}
        onSearchChange={setSearch}
        primaryAction={{
          label: `+ إضافة ${RESOURCE_TITLES[activeTab]}`,
          onClick: () => openAddModal(activeTab),
        }}
      />

      <div className="px-1 space-y-1">
        <h1 className="text-2xl font-bold text-foreground">موارد التشخيص والدعم</h1>
        <p className="text-sm text-muted-foreground">
          إدارة الأدلة والمستندات والإجراءات والتوجيهات الملحقة بالتشخيصات التربوية والنفسية.
        </p>
      </div>

      {/* Main Full-Width Odoo Notebook Tabs */}
      <div className="bg-card rounded-xl border border-border p-4 shadow-2xs">
        <OdooNotebook
          tabs={notebookTabs}
          defaultTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as ResourceType)}
        />
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  {editingResource ? '✎' : '+'}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">
                    {editingResource ? `تعديل ${RESOURCE_TITLES[modalType]}` : `إضافة ${RESOURCE_TITLES[modalType]} جديدة`}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    إدارة الموارد والدعامات الملحقة بالتشخيصات التربوية والنفسية.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="px-6 py-6 space-y-5 overflow-y-auto flex-1 min-h-0">
                <OdooGroup title="بيانات المورد الأساسية" colSpan={1}>
                  <div className="space-y-1.5 col-span-full">
                    <label className="text-xs font-semibold text-foreground">
                      اسم المورد <span className="text-destructive">*</span>
                    </label>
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

              {/* Pinned Modal Footer */}
              <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <span className="text-xs text-muted-foreground text-center sm:text-start">
                  الموارد المضافة تكون متاحة للربط بالتشخيصات الرسمية والخاصة.
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !nameAr.trim()}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
                  >
                    {saving ? 'جاري الحفظ…' : editingResource ? 'حفظ التعديلات' : 'إنشاء المورد'}
                  </button>
                </div>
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
