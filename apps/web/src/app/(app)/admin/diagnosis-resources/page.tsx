'use client';

import { useCallback, useEffect, useState } from 'react';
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
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooConfirmDialog } from '@/components/odoo/widgets';

type ResourceType = 'support-students' | 'support-counselors' | 'required-procedures' | 'direction-sheds';

interface BaseResource {
  id: number;
  nameAr: string;
  url?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  adviserId?: number | null;
  isPublished?: boolean;
}

type ResourceListItem = Omit<BaseResource, 'id'> & { id: string };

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
    const qParam = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    Promise.all([
      apiFetch<SupportStudentDto[]>(`/admin/support-students${qParam}`),
      apiFetch<SupportCounselorDto[]>(`/admin/support-counselors${qParam}`),
      apiFetch<RequiredProcedureDto[]>(`/admin/required-procedures${qParam}`),
      apiFetch<DirectionShedDto[]>(`/admin/direction-sheds${qParam}`),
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
  }, [search]);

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

  const filteredSupportStudents = supportStudents;
  const filteredSupportCounselors = supportCounselors;
  const filteredRequiredProcedures = requiredProcedures;
  const filteredDirectionSheds = directionSheds;

  const supportColumns = (type: ResourceType, originalList: BaseResource[]): OdooListColumn<ResourceListItem>[] => [
    {
      key: 'nameAr',
      label: 'اسم الدعامة',
      sortable: true,
      render: (_val, item) => (
        <button
          type="button"
          onClick={() => {
            const original = originalList.find((r) => r.id === Number(item.id));
            if (original) openEditModal(type, original);
          }}
          className="font-semibold text-foreground text-start hover:text-primary hover:underline transition-colors block"
        >
          {item.nameAr}
        </button>
      ),
    },
    {
      key: 'fileName',
      label: 'الملف المرفق',
      render: (_val, item) =>
        item.fileName ? (
          <span className="inline-flex items-center gap-1 font-mono text-xs bg-muted/60 px-2 py-0.5 rounded border border-border">
            {item.fileName} {item.fileType ? `(${item.fileType})` : ''}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">—</span>
        ),
    },
    {
      key: 'url',
      label: 'الرابط',
      render: (_val, item) =>
        item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline text-xs inline-flex items-center gap-1 font-medium"
          >
            معاينة ↗
          </a>
        ) : (
          <span className="text-muted-foreground text-xs">—</span>
        ),
    },
    {
      key: 'isPublished',
      label: 'نطاق الاعتماد',
      render: (_val, item) => {
        const original = originalList.find((r) => r.id === Number(item.id));
        const isPublished = original?.isPublished !== false;
        return isPublished ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-xs font-semibold">
            معتمد للجميع
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 text-xs font-semibold">
            خاص بمستشار (قيد النشر)
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, item) => {
        const original = originalList.find((r) => r.id === Number(item.id));
        return (
          <div className="flex items-center justify-end gap-1.5">
            {original?.isPublished === false && (
              <button
                type="button"
                title="قبول ونشر لجميع المستشارين"
                onClick={async () => {
                  try {
                    await apiFetch(`/admin/${type}/${item.id}/publish`, { method: 'POST' });
                    toast({ title: 'تم قبول السند ونشره لجميع المستشارين بنجاح.' });
                    loadAll();
                  } catch (err: unknown) {
                    toast({
                      title: err instanceof Error ? err.message : 'فشل نشر السند.',
                      variant: 'destructive',
                    });
                  }
                }}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-xs"
              >
                قبول ونشر للجميع
              </button>
            )}
            <button
              type="button"
              title="تعديل"
              onClick={() => original && openEditModal(type, original)}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              تعديل
            </button>
            <button
              type="button"
              title="أرشفة"
              onClick={() => setArchiveTarget({ type, id: Number(item.id) })}
              className="inline-flex h-8 items-center justify-center rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10 px-2.5 transition-colors"
            >
              أرشفة
            </button>
          </div>
        );
      },
    },
  ];

  const simpleColumns = (type: ResourceType, originalList: BaseResource[], label: string): OdooListColumn<ResourceListItem>[] => [
    {
      key: 'nameAr',
      label,
      sortable: true,
      render: (_val, item) => (
        <button
          type="button"
          onClick={() => {
            const original = originalList.find((r) => r.id === Number(item.id));
            if (original) openEditModal(type, original);
          }}
          className="font-semibold text-foreground text-start hover:text-primary hover:underline transition-colors block"
        >
          {item.nameAr}
        </button>
      ),
    },
    {
      key: 'isPublished',
      label: 'نطاق الاعتماد',
      render: (_val, item) => {
        const original = originalList.find((r) => r.id === Number(item.id));
        const isPublished = original?.isPublished !== false;
        return isPublished ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-xs font-semibold">
            معتمد للجميع
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 text-xs font-semibold">
            خاص بمستشار (قيد النشر)
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, item) => {
        const original = originalList.find((r) => r.id === Number(item.id));
        return (
          <div className="flex items-center justify-end gap-1.5">
            {original?.isPublished === false && (
              <button
                type="button"
                title="قبول ونشر لجميع المستشارين"
                onClick={async () => {
                  try {
                    await apiFetch(`/admin/${type}/${item.id}/publish`, { method: 'POST' });
                    toast({ title: 'تم قبول السند ونشره لجميع المستشارين بنجاح.' });
                    loadAll();
                  } catch (err: unknown) {
                    toast({
                      title: err instanceof Error ? err.message : 'فشل نشر السند.',
                      variant: 'destructive',
                    });
                  }
                }}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-xs"
              >
                قبول ونشر للجميع
              </button>
            )}
            <button
              type="button"
              title="تعديل"
              onClick={() => original && openEditModal(type, original)}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              تعديل
            </button>
            <button
              type="button"
              title="أرشفة"
              onClick={() => setArchiveTarget({ type, id: Number(item.id) })}
              className="inline-flex h-8 items-center justify-center rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10 px-2.5 transition-colors"
            >
              أرشفة
            </button>
          </div>
        );
      },
    },
  ];

  const renderResourceContent = (
    type: ResourceType,
    items: BaseResource[],
    columns: OdooListColumn<ResourceListItem>[],
  ) => (
    <div className="space-y-4 pt-3">
      <div className="flex items-center justify-end pb-1">
        <span className="text-xs text-muted-foreground">
          عرض <strong className="text-foreground tabular-nums">{items.length}</strong> عنصر
        </span>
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
        <OdooListView<ResourceListItem>
          columns={columns}
          data={items.map((i) => ({ ...i, id: String(i.id) }))}
          emptyMessage="لا توجد عناصر مسجلة حالياً."
        />
      )}
    </div>
  );

  const notebookTabs = [
    {
      id: 'support-students',
      label: 'دعامات التلميذ',
      badge: filteredSupportStudents.length,
      content: renderResourceContent('support-students', filteredSupportStudents, supportColumns('support-students', supportStudents)),
    },
    {
      id: 'support-counselors',
      label: 'دعامات المستشار',
      badge: filteredSupportCounselors.length,
      content: renderResourceContent('support-counselors', filteredSupportCounselors, supportColumns('support-counselors', supportCounselors)),
    },
    {
      id: 'required-procedures',
      label: 'الإجراءات المطلوبة',
      badge: filteredRequiredProcedures.length,
      content: renderResourceContent('required-procedures', filteredRequiredProcedures, simpleColumns('required-procedures', requiredProcedures, 'نص الإجراء المطلوب')),
    },
    {
      id: 'direction-sheds',
      label: 'التوجيهات',
      badge: filteredDirectionSheds.length,
      content: renderResourceContent('direction-sheds', filteredDirectionSheds, simpleColumns('direction-sheds', directionSheds, 'نص التوجيه والإرشاد')),
    },
  ];

  return (
    <div className="space-y-4">
      {/* ControlPanel Header */}
      <ControlPanel
        title="موارد التشخيص والدعم"
        subtitle="إدارة الدعامات والموارد الملحقة بالتشخيصات الرسمية (دعامات التلاميذ، المستشارين، الإجراءات، والتوجيهات)."
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'موارد التشخيص والدعم' },
        ]}
        searchPlaceholder="بحث في الموارد والدعامات..."
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={[
          { id: 'support-students', label: 'دعامات التلميذ', active: activeTab === 'support-students' },
          { id: 'support-counselors', label: 'دعامات المستشار', active: activeTab === 'support-counselors' },
          { id: 'required-procedures', label: 'الإجراءات المطلوبة', active: activeTab === 'required-procedures' },
          { id: 'direction-sheds', label: 'التوجيهات', active: activeTab === 'direction-sheds' },
        ]}
        onFilterToggle={(id) => setActiveTab(id as ResourceType)}
        groupByOptions={[
          { id: 'type', label: 'نوع المورد', active: true },
        ]}
        activeFilters={[
          { id: activeTab, label: RESOURCE_TITLES[activeTab] },
        ]}
        onFilterRemove={() => setActiveTab('support-students')}
        primaryAction={{
          label: `+ إضافة ${RESOURCE_TITLES[activeTab]}`,
          onClick: () => openAddModal(activeTab),
        }}
      />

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
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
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
