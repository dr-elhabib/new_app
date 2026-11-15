'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AudienceDto,
  GeneralObjectiveDto,
  HumanToolDto,
  OfficialTextCategoryDto,
  OfficialTextDto,
  TcCategoryDto,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooGroup, OdooNotebook, OdooSeparator } from '@/components/odoo/layout';
import { OdooEmptyState, OdooInput } from '@/components/odoo/inputs';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooConfirmDialog } from '@/components/odoo/widgets';

type LookupTab = 'categories' | 'audiences' | 'objectives' | 'human-tools' | 'official-texts';

export default function AdminCardLookupsPage() {
  const [activeTab, setActiveTab] = useState<LookupTab>('categories');
  const [search, setSearch] = useState('');

  // Lists
  const [categories, setCategories] = useState<TcCategoryDto[]>([]);
  const [audiences, setAudiences] = useState<AudienceDto[]>([]);
  const [objectives, setObjectives] = useState<GeneralObjectiveDto[]>([]);
  const [humanTools, setHumanTools] = useState<HumanToolDto[]>([]);
  const [officialTexts, setOfficialTexts] = useState<OfficialTextDto[]>([]);
  const [officialTextCategories, setOfficialTextCategories] = useState<OfficialTextCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [modalTab, setModalTab] = useState<LookupTab>('categories');
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [nameAr, setNameAr] = useState('');
  const [code, setCode] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [contentAr, setContentAr] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [number, setNumber] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');

  // Archive State
  const [archiveTarget, setArchiveTarget] = useState<{ tab: LookupTab; id: number } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'categories') {
        const data = await apiFetch<TcCategoryDto[]>('/admin/tc-categories');
        setCategories(data);
      } else if (activeTab === 'audiences') {
        const data = await apiFetch<AudienceDto[]>('/admin/audiences');
        setAudiences(data);
      } else if (activeTab === 'objectives') {
        const data = await apiFetch<GeneralObjectiveDto[]>('/admin/general-objectives');
        setObjectives(data);
      } else if (activeTab === 'human-tools') {
        const data = await apiFetch<HumanToolDto[]>('/admin/human-tools');
        setHumanTools(data);
      } else if (activeTab === 'official-texts') {
        const [texts, cats] = await Promise.all([
          apiFetch<OfficialTextDto[]>('/admin/official-texts'),
          apiFetch<OfficialTextCategoryDto[]>('/admin/official-text-categories'),
        ]);
        setOfficialTexts(texts);
        setOfficialTextCategories(cats);
      }
    } catch (err: unknown) {
      toast({
        title: 'خطأ في التحميل',
        description: err instanceof Error ? err.message : 'فشل تحميل البيانات',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setModalTab(activeTab);
    setNameAr('');
    setCode('');
    setNameEn('');
    setContentAr('');
    setFirstName('');
    setLastName('');
    setAddress('');
    setNumber('');
    setTitleAr('');
    setDate(new Date().toISOString().split('T')[0] ?? '');
    setCategoryId(officialTextCategories[0]?.id ?? '');
    setModalOpen(true);
  };

  const openEditModal = (item: any) => {
    setEditingId(item.id);
    setModalTab(activeTab);
    if (activeTab === 'categories') {
      setNameAr(item.nameAr || '');
      setCode(item.code || '');
      setNameEn(item.nameEn || '');
    } else if (activeTab === 'audiences') {
      setNameAr(item.nameAr || '');
    } else if (activeTab === 'objectives') {
      setContentAr(item.contentAr || '');
    } else if (activeTab === 'human-tools') {
      setFirstName(item.firstName || '');
      setLastName(item.lastName || '');
      setAddress(item.address || '');
    } else if (activeTab === 'official-texts') {
      setNumber(item.number || '');
      setTitleAr(item.titleAr || '');
      setDate(item.date || '');
      setCategoryId(item.categoryId || '');
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let endpoint = '';
      let payload: Record<string, unknown> = {};

      if (modalTab === 'categories') {
        endpoint = editingId ? `/admin/tc-categories/${editingId}` : '/admin/tc-categories';
        payload = { nameAr, code, nameEn };
      } else if (modalTab === 'audiences') {
        endpoint = editingId ? `/admin/audiences/${editingId}` : '/admin/audiences';
        payload = { nameAr };
      } else if (modalTab === 'objectives') {
        endpoint = editingId ? `/admin/general-objectives/${editingId}` : '/admin/general-objectives';
        payload = { contentAr };
      } else if (modalTab === 'human-tools') {
        endpoint = editingId ? `/admin/human-tools/${editingId}` : '/admin/human-tools';
        payload = { firstName, lastName, address: address || null };
      } else if (modalTab === 'official-texts') {
        endpoint = editingId ? `/admin/official-texts/${editingId}` : '/admin/official-texts';
        payload = { number, titleAr, date, categoryId: Number(categoryId) };
      }

      await apiFetch(endpoint, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      toast({
        title: 'تم الحفظ بنجاح',
        description: editingId ? 'تم تحديث البيانات.' : 'تمت إضافة البيانات الجديدة.',
      });
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطأ في الحفظ',
        description: err instanceof Error ? err.message : 'تعذر حفظ البيانات.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      let endpoint = '';
      if (archiveTarget.tab === 'categories') endpoint = `/admin/tc-categories/${archiveTarget.id}/archive`;
      else if (archiveTarget.tab === 'audiences') endpoint = `/admin/audiences/${archiveTarget.id}/archive`;
      else if (archiveTarget.tab === 'objectives') endpoint = `/admin/general-objectives/${archiveTarget.id}/archive`;
      else if (archiveTarget.tab === 'human-tools') endpoint = `/admin/human-tools/${archiveTarget.id}/archive`;
      else if (archiveTarget.tab === 'official-texts') endpoint = `/admin/official-texts/${archiveTarget.id}/archive`;

      await apiFetch(endpoint, { method: 'POST' });
      toast({ title: 'تمت الأرشفة', description: 'تمت أرشفة العنصر بنجاح.' });
      setArchiveTarget(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطأ في الأرشفة',
        description: err instanceof Error ? err.message : 'تعذر أرشفة العنصر.',
        variant: 'destructive',
      });
    }
  };

  // Filtered rows
  const filteredCategories = useMemo(
    () =>
      categories
        .filter(
          (c) =>
            c.nameAr.includes(search) ||
            c.code.toLowerCase().includes(search.toLowerCase()) ||
            c.nameEn.toLowerCase().includes(search.toLowerCase()),
        )
        .map((c) => ({ ...c, id: String(c.id) })),
    [categories, search],
  );

  const filteredAudiences = useMemo(
    () =>
      audiences
        .filter((a) => a.nameAr.includes(search))
        .map((a) => ({ ...a, id: String(a.id) })),
    [audiences, search],
  );

  const filteredObjectives = useMemo(
    () =>
      objectives
        .filter((o) => o.contentAr.includes(search))
        .map((o) => ({ ...o, id: String(o.id) })),
    [objectives, search],
  );

  const filteredHumanTools = useMemo(
    () =>
      humanTools
        .filter(
          (h) =>
            h.firstName.includes(search) ||
            h.lastName.includes(search) ||
            (h.address && h.address.includes(search)),
        )
        .map((h) => ({ ...h, id: String(h.id) })),
    [humanTools, search],
  );

  const filteredOfficialTexts = useMemo(
    () =>
      officialTexts
        .filter(
          (ot) =>
            ot.number.includes(search) ||
            ot.titleAr.includes(search) ||
            (ot.category?.nameAr && ot.category.nameAr.includes(search)),
        )
        .map((ot) => ({ ...ot, id: String(ot.id) })),
    [officialTexts, search],
  );

  // Column definitions
  const categoryColumns: OdooListColumn<typeof filteredCategories[0]>[] = [
    { key: 'nameAr', label: 'اسم التصنيف', sortable: true },
    { key: 'code', label: 'الرمز', sortable: true },
    { key: 'nameEn', label: 'الاسم باللاتينية', sortable: true },
  ];

  const audienceColumns: OdooListColumn<typeof filteredAudiences[0]>[] = [
    { key: 'nameAr', label: 'الفئة المستهدفة', sortable: true },
  ];

  const objectiveColumns: OdooListColumn<typeof filteredObjectives[0]>[] = [
    { key: 'contentAr', label: 'نص الهدف العام', sortable: true },
  ];

  const humanToolColumns: OdooListColumn<typeof filteredHumanTools[0]>[] = [
    { key: 'lastName', label: 'اللقب', sortable: true },
    { key: 'firstName', label: 'الاسم', sortable: true },
    { key: 'address', label: 'العنوان / الوظيفة', sortable: true },
  ];

  const officialTextColumns: OdooListColumn<typeof filteredOfficialTexts[0]>[] = [
    { key: 'number', label: 'رقم النص', sortable: true },
    { key: 'titleAr', label: 'عنوان النص', sortable: true },
    { key: 'date', label: 'تاريخ الصدور', sortable: true },
    {
      key: 'category',
      label: 'الصنف',
      render: (_val: unknown, row: any) => row.category?.nameAr || '—',
    },
  ];

  const renderActionButtons = (_val: unknown, row: any) => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => openEditModal({ ...row, id: Number(row.id) })}
        className="rounded px-2 py-1 text-xs text-blue-600 hover:bg-blue-50"
        title="تعديل"
      >
        تعديل
      </button>
      <button
        type="button"
        onClick={() => setArchiveTarget({ tab: activeTab, id: Number(row.id) })}
        className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
        title="أرشفة"
      >
        أرشفة
      </button>
    </div>
  );

  return (
    <div className="space-y-4 p-6">
      <h1 className="sr-only">معطيات البطاقات</h1>
      <ControlPanel
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'معطيات البطاقات' },
        ]}
        searchPlaceholder="بحث في المعطيات..."
        searchQuery={search}
        onSearchChange={setSearch}
        primaryAction={{
          label: 'إضافة جديد',
          onClick: openCreateModal,
        }}
      />

      <OdooNotebook
        defaultTab="categories"
        onChange={(tab) => {
          setActiveTab(tab as LookupTab);
          setSearch('');
        }}
        tabs={[
          {
            id: 'categories',
            label: 'تصنيفات البطاقات',
            content: (
              <div className="pt-4">
                {loading ? (
                  <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل البيانات…</div>
                ) : filteredCategories.length === 0 ? (
                  <OdooEmptyState
                    title="لا توجد تصنيفات"
                    description="لم يتم تسجيل أي تصنيف للبطاقات حتى الآن."
                    actionLabel="إضافة تصنيف"
                    onAction={openCreateModal}
                  />
                ) : (
                  <OdooListView
                    columns={[
                      ...categoryColumns,
                      {
                        key: 'actions' as any,
                        label: 'إجراءات',
                        render: renderActionButtons,
                      },
                    ]}
                    data={filteredCategories}
                  />
                )}
              </div>
            ),
          },
          {
            id: 'audiences',
            label: 'الفئات المستهدفة',
            content: (
              <div className="pt-4">
                {loading ? (
                  <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل البيانات…</div>
                ) : filteredAudiences.length === 0 ? (
                  <OdooEmptyState
                    title="لا توجد فئات مستهدفة"
                    description="لم يتم تسجيل أي فئة مستهدفة حتى الآن."
                    actionLabel="إضافة فئة"
                    onAction={openCreateModal}
                  />
                ) : (
                  <OdooListView
                    columns={[
                      ...audienceColumns,
                      {
                        key: 'actions' as any,
                        label: 'إجراءات',
                        render: renderActionButtons,
                      },
                    ]}
                    data={filteredAudiences}
                  />
                )}
              </div>
            ),
          },
          {
            id: 'objectives',
            label: 'الأهداف العامة',
            content: (
              <div className="pt-4">
                {loading ? (
                  <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل البيانات…</div>
                ) : filteredObjectives.length === 0 ? (
                  <OdooEmptyState
                    title="لا توجد أهداف عامة"
                    description="لم يتم تسجيل أي هدف عام حتى الآن."
                    actionLabel="إضافة هدف"
                    onAction={openCreateModal}
                  />
                ) : (
                  <OdooListView
                    columns={[
                      ...objectiveColumns,
                      {
                        key: 'actions' as any,
                        label: 'إجراءات',
                        render: renderActionButtons,
                      },
                    ]}
                    data={filteredObjectives}
                  />
                )}
              </div>
            ),
          },
          {
            id: 'human-tools',
            label: 'الوسائل البشرية',
            content: (
              <div className="pt-4">
                {loading ? (
                  <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل البيانات…</div>
                ) : filteredHumanTools.length === 0 ? (
                  <OdooEmptyState
                    title="لا توجد وسائل بشرية"
                    description="لم يتم تسجيل أي وسيلة بشرية حتى الآن."
                    actionLabel="إضافة وسيلة بشرية"
                    onAction={openCreateModal}
                  />
                ) : (
                  <OdooListView
                    columns={[
                      ...humanToolColumns,
                      {
                        key: 'actions' as any,
                        label: 'إجراءات',
                        render: renderActionButtons,
                      },
                    ]}
                    data={filteredHumanTools}
                  />
                )}
              </div>
            ),
          },
          {
            id: 'official-texts',
            label: 'النصوص الرسمية',
            content: (
              <div className="pt-4">
                {loading ? (
                  <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل البيانات…</div>
                ) : filteredOfficialTexts.length === 0 ? (
                  <OdooEmptyState
                    title="لا توجد نصوص رسمية"
                    description="لم يتم تسجيل أي نص رسمي حتى الآن."
                    actionLabel="إضافة نص رسمي"
                    onAction={openCreateModal}
                  />
                ) : (
                  <OdooListView
                    columns={[
                      ...officialTextColumns,
                      {
                        key: 'actions' as any,
                        label: 'إجراءات',
                        render: renderActionButtons,
                      },
                    ]}
                    data={filteredOfficialTexts}
                  />
                )}
              </div>
            ),
          },
        ]}
      />

      {/* Create / Edit Modal Dialog */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg bg-background p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold">
              {editingId ? 'تعديل المعطيات' : 'إضافة معطيات جديدة'}
            </h2>
            <form onSubmit={handleSave} className="space-y-4">
              {modalTab === 'categories' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">اسم التصنيف بالعربية *</label>
                    <OdooInput
                      value={nameAr}
                      onChange={(e) => setNameAr(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">الرمز *</label>
                    <OdooInput
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">الاسم باللاتينية *</label>
                    <OdooInput
                      value={nameEn}
                      onChange={(e) => setNameEn(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              {modalTab === 'audiences' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">اسم الفئة المستهدفة *</label>
                  <OdooInput
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    required
                  />
                </div>
              )}

              {modalTab === 'objectives' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">نص الهدف العام *</label>
                  <OdooInput
                    value={contentAr}
                    onChange={(e) => setContentAr(e.target.value)}
                    required
                  />
                </div>
              )}

              {modalTab === 'human-tools' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">اللقب *</label>
                    <OdooInput
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">الاسم *</label>
                    <OdooInput
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">العنوان / الوظيفة</label>
                    <OdooInput
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                </>
              )}

              {modalTab === 'official-texts' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">رقم النص *</label>
                    <OdooInput
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">عنوان النص *</label>
                    <OdooInput
                      value={titleAr}
                      onChange={(e) => setTitleAr(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">تاريخ الصدور *</label>
                    <OdooInput
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>
                  {officialTextCategories.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">الصنف *</label>
                      <select
                        value={String(categoryId)}
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCategoryId(Number(e.target.value))}
                        required
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {officialTextCategories.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.nameAr}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-input px-4 py-2 text-sm hover:bg-muted"
                  disabled={saving}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                  disabled={saving}
                >
                  {saving ? 'جارٍ الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Confirm Dialog */}
      <OdooConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        title="تأكيد الأرشفة"
        description="هل أنت متأكد من رغبتك في أرشفة هذا العنصر؟ لن يظهر في القوائم النشطة بعد ذلك."
        confirmLabel="تأكيد الأرشفة"
        cancelLabel="إلغاء"
        variant="danger"
        onConfirm={handleArchive}
      />
    </div>
  );
}
