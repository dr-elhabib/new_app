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
import { toast } from '@/components/ui/use-toast';
import {
  type CardLookupKind,
  type CardLookupTypes,
  cardLookupsService,
} from '@/services/card-lookups.service';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooNotebook } from '@/components/odoo/layout';
import { OdooEmptyState, OdooInput } from '@/components/odoo/inputs';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooConfirmDialog } from '@/components/odoo/widgets';

type LookupTab = 'categories' | 'audiences' | 'objectives' | 'human-tools' | 'official-texts' | 'sub-objectives';

/** The lookup table each tab edits (sub-objectives belong to general objectives). */
const TAB_KIND: Record<Exclude<LookupTab, 'sub-objectives'>, CardLookupKind> = {
  categories: 'tc-categories',
  audiences: 'audiences',
  objectives: 'general-objectives',
  'human-tools': 'human-tools',
  'official-texts': 'official-texts',
};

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

  // Sub-objective Modal State
  const [subObjectiveModalOpen, setSubObjectiveModalOpen] = useState(false);
  const [subObjectiveParentId, setSubObjectiveParentId] = useState<number | null>(null);
  const [subObjectiveEditingId, setSubObjectiveEditingId] = useState<number | null>(null);
  const [subObjectiveContentAr, setSubObjectiveContentAr] = useState('');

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
        setCategories(await cardLookupsService.list('tc-categories', search));
      } else if (activeTab === 'audiences') {
        setAudiences(await cardLookupsService.list('audiences', search));
      } else if (activeTab === 'objectives') {
        setObjectives(await cardLookupsService.list('general-objectives', search));
      } else if (activeTab === 'human-tools') {
        setHumanTools(await cardLookupsService.list('human-tools', search));
      } else if (activeTab === 'official-texts') {
        const [texts, cats] = await Promise.all([
          cardLookupsService.list('official-texts', search),
          cardLookupsService.officialTextCategories(),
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
  }, [activeTab, search]);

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

  const openEditModal = (item: Record<string, unknown>) => {
    setEditingId(Number(item.id));
    setModalTab(activeTab);
    if (activeTab === 'categories') {
      setNameAr((item.nameAr as string) || '');
      setCode((item.code as string) || '');
      setNameEn((item.nameEn as string) || '');
    } else if (activeTab === 'audiences') {
      setNameAr((item.nameAr as string) || '');
    } else if (activeTab === 'objectives') {
      setContentAr((item.contentAr as string) || '');
    } else if (activeTab === 'human-tools') {
      setFirstName((item.firstName as string) || '');
      setLastName((item.lastName as string) || '');
      setAddress((item.address as string) || '');
    } else if (activeTab === 'official-texts') {
      setNumber((item.number as string) || '');
      setTitleAr((item.titleAr as string) || '');
      setDate((item.date as string) || '');
      setCategoryId(item.categoryId ? Number(item.categoryId) : '');
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Create, or update the row being edited — one typed call per lookup kind.
      const upsert = <K extends CardLookupKind>(
        kind: K,
        input: CardLookupTypes[K]['create'] & CardLookupTypes[K]['update'],
      ) =>
        editingId
          ? cardLookupsService.update(kind, editingId, input)
          : cardLookupsService.create(kind, input);

      if (modalTab === 'categories') {
        await upsert('tc-categories', { nameAr, code, nameEn });
      } else if (modalTab === 'audiences') {
        await upsert('audiences', { nameAr });
      } else if (modalTab === 'objectives') {
        await upsert('general-objectives', { contentAr });
      } else if (modalTab === 'human-tools') {
        await upsert('human-tools', { firstName, lastName, address: address || null });
      } else if (modalTab === 'official-texts') {
        await upsert('official-texts', { number, titleAr, date, categoryId: Number(categoryId) });
      }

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

  const handleSaveSubObjective = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (subObjectiveEditingId) {
        await cardLookupsService.updateSubObjective(subObjectiveEditingId, {
          contentAr: subObjectiveContentAr,
        });
      } else if (subObjectiveParentId) {
        await cardLookupsService.createSubObjective(subObjectiveParentId, {
          contentAr: subObjectiveContentAr,
        });
      }
      toast({
        title: 'تم الحفظ بنجاح',
        description: subObjectiveEditingId ? 'تم تحديث الهدف الفرعي.' : 'تمت إضافة الهدف الفرعي.',
      });
      setSubObjectiveModalOpen(false);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطأ في الحفظ',
        description: err instanceof Error ? err.message : 'تعذر حفظ الهدف الفرعي.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await cardLookupsService.archive(
        archiveTarget.tab === 'sub-objectives' ? 'sub-objectives' : TAB_KIND[archiveTarget.tab],
        archiveTarget.id,
      );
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
    () => categories.map((c) => ({ ...c, id: String(c.id) })),
    [categories],
  );

  const filteredAudiences = useMemo(
    () => audiences.map((a) => ({ ...a, id: String(a.id) })),
    [audiences],
  );

  const filteredObjectives = objectives;

  const filteredHumanTools = useMemo(
    () => humanTools.map((h) => ({ ...h, id: String(h.id) })),
    [humanTools],
  );

  const filteredOfficialTexts = useMemo(
    () => officialTexts.map((ot) => ({ ...ot, id: String(ot.id) })),
    [officialTexts],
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

  const _objectiveColumns: OdooListColumn<typeof filteredObjectives[0]>[] = [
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
      render: (_val: unknown, row: Record<string, unknown>) =>
        (row.category as { nameAr?: string } | undefined)?.nameAr || '—',
    },
  ];

  const renderActionButtons = (_val: unknown, row: Record<string, unknown>) => (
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
      <ControlPanel
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'معطيات البطاقات' },
        ]}
        title="معطيات البطاقات"
        subtitle="إدارة الجداول المرجعية وتصنيفات البطاقات التقنية"
        searchPlaceholder="بحث في المعطيات…"
        searchQuery={search}
        onSearchChange={setSearch}
        primaryAction={{
          label: 'إضافة',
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
                        key: 'actions' as never,
                        label: 'الإجراءات',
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
                        key: 'actions' as never,
                        label: 'الإجراءات',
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
              <div className="pt-4 space-y-4">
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
                  <div className="space-y-3">
                    {filteredObjectives.map((obj) => {
                      const subs = obj.subObjectives || [];
                      return (
                        <div key={obj.id} className="rounded-lg border bg-card p-4 transition-colors">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-1">
                              <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                                {obj.contentAr}
                              </h3>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setSubObjectiveEditingId(null);
                                  setSubObjectiveParentId(obj.id);
                                  setSubObjectiveContentAr('');
                                  setSubObjectiveModalOpen(true);
                                }}
                                className="rounded px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 border border-primary/20 transition-colors"
                              >
                                + إضافة هدف فرعي
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal({ ...obj, id: obj.id })}
                                className="rounded px-2 py-1 text-xs text-blue-600 hover:bg-blue-50"
                                title="تعديل"
                              >
                                تعديل
                              </button>
                              <button
                                type="button"
                                onClick={() => setArchiveTarget({ tab: 'objectives', id: obj.id })}
                                className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                                title="أرشفة"
                              >
                                أرشفة
                              </button>
                            </div>
                          </div>

                          {/* Sub-objectives list */}
                          <div className="mt-3 ps-5 border-s-2 border-muted ms-2 space-y-2">
                            <div className="text-xs font-semibold text-muted-foreground">الأهداف الفرعية:</div>
                            {subs.length === 0 ? (
                              <div className="text-xs text-muted-foreground italic">لا توجد أهداف فرعية مسجلة بعد.</div>
                            ) : (
                              <ul className="space-y-1.5">
                                {subs.map((sub) => (
                                  <li key={sub.id} className="flex items-center justify-between text-xs py-1 px-2 rounded hover:bg-muted/50 group">
                                    <span className="flex items-center gap-2 text-foreground">
                                      <span className="text-muted-foreground">•</span>
                                      {sub.contentAr}
                                    </span>
                                    <div className="flex items-center gap-2 opacity-80 group-hover:opacity-100">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSubObjectiveEditingId(sub.id);
                                          setSubObjectiveParentId(obj.id);
                                          setSubObjectiveContentAr(sub.contentAr);
                                          setSubObjectiveModalOpen(true);
                                        }}
                                        className="text-blue-600 hover:underline"
                                      >
                                        تعديل
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setArchiveTarget({ tab: 'sub-objectives', id: sub.id })}
                                        className="text-red-600 hover:underline"
                                      >
                                        أرشفة
                                      </button>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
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
                        key: 'actions' as never,
                        label: 'الإجراءات',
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
                        key: 'actions' as never,
                        label: 'الإجراءات',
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

      {/* Sub-Objective Create / Edit Modal Dialog */}
      {subObjectiveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg bg-background p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold">
              {subObjectiveEditingId ? 'تعديل الهدف الفرعي' : 'إضافة هدف فرعي'}
            </h2>
            <form onSubmit={handleSaveSubObjective} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="sub-objective-input" className="text-xs font-semibold text-foreground">
                  نص الهدف الفرعي *
                </label>
                <OdooInput
                  id="sub-objective-input"
                  value={subObjectiveContentAr}
                  onChange={(e) => setSubObjectiveContentAr(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setSubObjectiveModalOpen(false)}
                  className="px-4 py-2 border rounded-md text-sm hover:bg-muted transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
                >
                  {saving ? 'جاري الحفظ…' : 'حفظ'}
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
