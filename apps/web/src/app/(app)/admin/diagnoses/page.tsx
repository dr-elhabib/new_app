'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  AdviserSupportDto,
  CreateDiagnosisInput,
  DiagnosisSupport,
  DiagnosisView,
  DirectionShedDto,
  RequiredProcedureDto,
  SupportCounselorDto,
  SupportStudentDto,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/ui/use-toast';
import { SearchSelection } from '@/components/ui/form';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooGroup, OdooNotebook, OdooSeparator } from '@/components/odoo/layout';
import { OdooEmptyState, OdooInput, OdooTextarea } from '@/components/odoo/inputs';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooConfirmDialog, OdooTagColorEdit, type OdooTag } from '@/components/odoo/widgets';

type DiagnosisListItem = Omit<DiagnosisView, 'id'> & { id: string };

export default function AdminDiagnosesPage() {
  // Catalogue state
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Search & Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<string>('categoryAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [groupByCat, setGroupByCat] = useState(false);
  const [currentView, setCurrentView] = useState<'list' | 'kanban'>('list');

  // Suggestions state
  const [suggestions, setSuggestions] = useState<AdviserSupportDto[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Modal State for Diagnosis Create/Edit
  const [diagModalOpen, setDiagModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [categoryAr, setCategoryAr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [supports, setSupports] = useState<DiagnosisSupport[]>([]);
  const [legalProcedures, setLegalProcedures] = useState<string[]>([]);
  const [directions, setDirections] = useState<string[]>([]);
  const [savingDiag, setSavingDiag] = useState(false);

  // Available resources for linking
  const [availableSupportStudents, setAvailableSupportStudents] = useState<SupportStudentDto[]>([]);
  const [availableSupportCounselors, setAvailableSupportCounselors] = useState<SupportCounselorDto[]>([]);
  const [availableRequiredProcedures, setAvailableRequiredProcedures] = useState<RequiredProcedureDto[]>([]);
  const [availableDirectionSheds, setAvailableDirectionSheds] = useState<DirectionShedDto[]>([]);

  // Selected resource IDs in modal
  const [selectedSupportStudentIds, setSelectedSupportStudentIds] = useState<string[]>([]);
  const [selectedSupportCounselorIds, setSelectedSupportCounselorIds] = useState<string[]>([]);
  const [selectedRequiredProcedureIds, setSelectedRequiredProcedureIds] = useState<string[]>([]);
  const [selectedDirectionShedIds, setSelectedDirectionShedIds] = useState<string[]>([]);

  // Archive & Decline Confirmations
  const [archiveConfirmId, setArchiveConfirmId] = useState<number | null>(null);
  const [declineConfirmId, setDeclineConfirmId] = useState<number | null>(null);

  // Tag color edit
  const [editingTag, setEditingTag] = useState<OdooTag | null>(null);
  const [categoryColors, setCategoryColors] = useState<Record<string, number>>({});
  const [allCategories, setAllCategories] = useState<string[]>([]);

  // Temp item inputs for lists
  const [tempSupportTitle, setTempSupportTitle] = useState('');
  const [tempSupportBody, setTempSupportBody] = useState('');
  const [tempProc, setTempProc] = useState('');
  const [tempDir, setTempDir] = useState('');

  const loadDiagnoses = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (categoryFilter) params.set('category', categoryFilter);
    if (search.trim()) params.set('q', search.trim());
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : '';

    apiFetch<DiagnosisView[]>(`/admin/diagnoses${qs}`)
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setDiagnoses(list);
        setAllCategories((prev) =>
          prev.length === 0 && !categoryFilter && !search.trim()
            ? Array.from(new Set(list.map((d) => d.categoryAr).filter(Boolean)))
            : prev,
        );
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل التشخيصات.',
        });
      })
      .finally(() => setLoading(false));
  }, [categoryFilter, search, sortBy, sortOrder]);

  const loadSuggestions = useCallback(() => {
    setLoadingSuggestions(true);
    apiFetch<AdviserSupportDto[]>('/admin/supports/suggestions')
      .then((data) => setSuggestions(data))
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل مقترحات المستشارين.',
        });
      })
      .finally(() => setLoadingSuggestions(false));
  }, []);

  const loadResources = useCallback(() => {
    Promise.all([
      apiFetch<SupportStudentDto[]>('/admin/support-students').catch(() => []),
      apiFetch<SupportCounselorDto[]>('/admin/support-counselors').catch(() => []),
      apiFetch<RequiredProcedureDto[]>('/admin/required-procedures').catch(() => []),
      apiFetch<DirectionShedDto[]>('/admin/direction-sheds').catch(() => []),
    ]).then(([ss, sc, rp, ds]) => {
      setAvailableSupportStudents(Array.isArray(ss) ? ss : []);
      setAvailableSupportCounselors(Array.isArray(sc) ? sc : []);
      setAvailableRequiredProcedures(Array.isArray(rp) ? rp : []);
      setAvailableDirectionSheds(Array.isArray(ds) ? ds : []);
    });
  }, []);

  useEffect(() => {
    loadDiagnoses();
    loadSuggestions();
    loadResources();
  }, [loadDiagnoses, loadSuggestions, loadResources]);

  const categories = useMemo(
    () => (allCategories.length > 0 ? allCategories : Array.from(new Set(diagnoses.map((d) => d.categoryAr).filter(Boolean)))),
    [allCategories, diagnoses],
  );

  const filterOptions = useMemo(
    () => [
      { id: '', label: 'جميع الفئات', active: categoryFilter === '' },
      ...categories.map((c) => ({ id: c, label: c, active: categoryFilter === c })),
    ],
    [categories, categoryFilter],
  );

  const openCreateModal = () => {
    setEditingId(null);
    setCategoryAr('');
    setTitleAr('');
    setDescriptionAr('');
    setSupports([]);
    setLegalProcedures([]);
    setDirections([]);
    setSelectedSupportStudentIds([]);
    setSelectedSupportCounselorIds([]);
    setSelectedRequiredProcedureIds([]);
    setSelectedDirectionShedIds([]);
    setTempSupportTitle('');
    setTempSupportBody('');
    setTempProc('');
    setTempDir('');
    setDiagModalOpen(true);
  };

  const openEditModal = (diag: DiagnosisView) => {
    setEditingId(diag.id);
    setCategoryAr(diag.categoryAr);
    setTitleAr(diag.titleAr);
    setDescriptionAr(diag.descriptionAr ?? '');
    setSupports(
      diag.supports
        .filter((s) => s.origin === 'OFFICIAL')
        .map((s) => ({ key: s.key, titleAr: s.titleAr, bodyAr: s.bodyAr ?? '' })),
    );
    setLegalProcedures(diag.legalProcedures ?? []);
    setDirections(diag.directions ?? []);
    setSelectedSupportStudentIds((diag.supportStudents ?? []).map((s) => String(s.id)));
    setSelectedSupportCounselorIds((diag.supportCounselors ?? []).map((s) => String(s.id)));
    setSelectedRequiredProcedureIds((diag.requiredProcedures ?? []).map((p) => String(p.id)));
    setSelectedDirectionShedIds((diag.directionSheds ?? []).map((d) => String(d.id)));
    setTempSupportTitle('');
    setTempSupportBody('');
    setTempProc('');
    setTempDir('');
    setDiagModalOpen(true);
  };

  const handleSaveDiag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryAr.trim() || !titleAr.trim()) return;
    setSavingDiag(true);
    setMsg(null);
    try {
      const payload: CreateDiagnosisInput = {
        categoryAr: categoryAr.trim(),
        titleAr: titleAr.trim(),
        descriptionAr: descriptionAr.trim() || null,
        supports,
        legalProcedures,
        directions,
      };

      let diagId = editingId;
      if (editingId) {
        await apiFetch(`/admin/diagnoses/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'ok', text: 'تم تحديث التشخيص وزيادة رقم الإصدار بنجاح.' });
      } else {
        const created = await apiFetch<DiagnosisView>('/admin/diagnoses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        diagId = created?.id;
        setMsg({ type: 'ok', text: 'تم إنشاء التشخيص الرسمي بنجاح.' });
      }

      if (diagId) {
        await Promise.all([
          apiFetch(`/admin/diagnoses/${diagId}/support-students`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedSupportStudentIds.map(Number) }),
          }).catch(() => {}),
          apiFetch(`/admin/diagnoses/${diagId}/support-counselors`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedSupportCounselorIds.map(Number) }),
          }).catch(() => {}),
          apiFetch(`/admin/diagnoses/${diagId}/required-procedures`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedRequiredProcedureIds.map(Number) }),
          }).catch(() => {}),
          apiFetch(`/admin/diagnoses/${diagId}/direction-sheds`, {
            method: 'PUT',
            body: JSON.stringify({ ids: selectedDirectionShedIds.map(Number) }),
          }).catch(() => {}),
        ]);
      }

      setDiagModalOpen(false);
      loadDiagnoses();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل حفظ التشخيص.',
        variant: 'destructive',
      });
    } finally {
      setSavingDiag(false);
    }
  };

  const handleArchiveDiag = async () => {
    if (!archiveConfirmId) return;
    try {
      await apiFetch(`/admin/diagnoses/${archiveConfirmId}/archive`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تمت أرشفة التشخيص بنجاح.' });
      setArchiveConfirmId(null);
      loadDiagnoses();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة التشخيص.',
        variant: 'destructive',
      });
    }
  };

  const handleAcceptSuggestion = async (id: number) => {
    try {
      await apiFetch(`/admin/supports/${id}/accept`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم قبول المقترح وإدراجه ضمن الدليل الرسمي وإشعار المستشار.' });
      loadSuggestions();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل قبول المقترح.',
        variant: 'destructive',
      });
    }
  };

  const handleDeclineSuggestion = async () => {
    if (!declineConfirmId) return;
    try {
      await apiFetch(`/admin/supports/${declineConfirmId}/decline`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم رفض المقترح وإشعار المستشار.' });
      setDeclineConfirmId(null);
      loadSuggestions();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل رفض المقترح.',
        variant: 'destructive',
      });
    }
  };

  const diagColumns: OdooListColumn<DiagnosisListItem>[] = [
    {
      key: 'categoryAr',
      label: 'الفئة',
      sortable: true,
      render: (_val, d) => (
        <button
          type="button"
          onClick={() =>
            setEditingTag({
              id: d.categoryAr,
              label: d.categoryAr,
              color: categoryColors[d.categoryAr] ?? 1,
            })
          }
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
          title="تعديل لون الفئة"
        >
          <span>{d.categoryAr}</span>
          <span className="text-[10px] opacity-60">✎</span>
        </button>
      ),
    },
    {
      key: 'titleAr',
      label: 'عنوان التشخيص',
      sortable: true,
      render: (_val, d) => (
        <button
          type="button"
          onClick={() => {
            const original = diagnoses.find((diag) => diag.id === Number(d.id));
            if (original) openEditModal(original);
          }}
          className="font-semibold text-foreground text-start hover:text-primary hover:underline transition-colors block"
        >
          {d.titleAr}
        </button>
      ),
    },
    {
      key: 'supports',
      label: 'أساليب الدعم',
      render: (_val, d) => (
        <span className="text-muted-foreground text-xs">{d.supports.length} أسلوب</span>
      ),
    },
    {
      key: 'resources',
      label: 'الموارد الملحقة',
      render: (_val, d) => {
        const total =
          (d.supportStudents?.length ?? 0) +
          (d.supportCounselors?.length ?? 0) +
          (d.requiredProcedures?.length ?? 0) +
          (d.directionSheds?.length ?? 0);
        return (
          <span className="text-muted-foreground text-xs">
            {total > 0 ? `${total} مورد ملحق` : '—'}
          </span>
        );
      },
    },
    {
      key: 'legalProcedures',
      label: 'الإجراءات القانونية',
      render: (_val, d) => (
        <span className="text-muted-foreground text-xs">{d.legalProcedures?.length ?? 0} إجراء</span>
      ),
    },
    {
      key: 'directions',
      label: 'التوجيهات',
      render: (_val, d) => (
        <span className="text-muted-foreground text-xs">{d.directions?.length ?? 0} توجيه</span>
      ),
    },
    {
      key: 'version',
      label: 'الإصدار',
      sortable: true,
      render: (_val, d) => (
        <span className="font-mono text-xs tabular-nums text-muted-foreground">v{d.version}</span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, d) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/admin/diagnoses/${d.id}/rules`}
            className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            شروط الاقتراح
          </Link>
          <button
            type="button"
            onClick={() => {
              const original = diagnoses.find((diag) => diag.id === Number(d.id));
              if (original) openEditModal(original);
            }}
            className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            تعديل
          </button>
          <button
            type="button"
            onClick={() => setArchiveConfirmId(Number(d.id))}
            className="inline-flex h-8 items-center justify-center rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10 px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            أرشفة
          </button>
        </div>
      ),
    },
  ];

  const renderKanbanView = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {diagnoses.map((diag) => {
        const totalResources =
          (diag.supportStudents?.length ?? 0) +
          (diag.supportCounselors?.length ?? 0) +
          (diag.requiredProcedures?.length ?? 0) +
          (diag.directionSheds?.length ?? 0);
        return (
          <div
            key={diag.id}
            className="border border-border rounded-xl p-5 bg-card space-y-4 hover:border-primary/40 transition-colors shadow-2xs flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-primary/10 text-primary">
                  {diag.categoryAr}
                </span>
                <span className="text-xs font-mono text-muted-foreground">v{diag.version}</span>
              </div>
              <h3 className="text-base font-bold text-foreground leading-snug">{diag.titleAr}</h3>
              {diag.descriptionAr && (
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                  {diag.descriptionAr}
                </p>
              )}
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="bg-muted/50 px-2 py-0.5 rounded">
                  {diag.supports.length} أسلوب دعم
                </span>
                <span className="bg-muted/50 px-2 py-0.5 rounded">
                  {totalResources} مورد ملحق
                </span>
                <span className="bg-muted/50 px-2 py-0.5 rounded">
                  {diag.legalProcedures?.length ?? 0} إجراء قانوني
                </span>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                <Link
                  href={`/admin/diagnoses/${diag.id}/rules`}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  شروط الاقتراح ←
                </Link>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(diag)}
                    className="inline-flex h-7 items-center justify-center rounded border border-input bg-card px-2 text-xs font-medium hover:bg-muted"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchiveConfirmId(diag.id)}
                    className="inline-flex h-7 items-center justify-center rounded text-xs font-medium text-destructive hover:bg-destructive/10 px-2"
                  >
                    أرشفة
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  const catalogueContent = (
    <div className="space-y-4 pt-3">
      <div className="flex items-center justify-end pb-1">
        <span className="text-xs text-muted-foreground">
          عرض <strong className="text-foreground tabular-nums">{diagnoses.length}</strong> من إجمالي{' '}
          <strong className="text-foreground tabular-nums">{diagnoses.length}</strong> تشخيصاً رسمياً
        </span>
      </div>

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل الدليل الرسمي…
        </div>
      ) : diagnoses.length === 0 ? (
        <OdooEmptyState
          title={search || categoryFilter ? 'لا توجد نتائج تطابق معايير البحث.' : 'لا توجد تشخيصات مسجلة حالياً.'}
          description={
            search || categoryFilter
              ? 'حاول تعديل عبارة البحث أو تغيير الفئة المحددة.'
              : 'يمكنك البدء بإنشاء تشخيص رسمي جديد للدليل.'
          }
          actionLabel="+ تشخيص رسمي جديد"
          onAction={openCreateModal}
        />
      ) : currentView === 'list' ? (
        <OdooListView<DiagnosisListItem>
          columns={diagColumns}
          data={diagnoses.map((d) => ({ ...d, id: String(d.id) }))}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={(col, dir) => {
            setSortBy(col);
            setSortOrder(dir);
          }}
          emptyMessage="لا توجد تشخيصات مسجلة حالياً."
        />
      ) : (
        renderKanbanView()
      )}
    </div>
  );

  const suggestionsContent = (
    <div className="space-y-4 pt-3">
      {loadingSuggestions ? (
        <div className="p-12 text-center text-muted-foreground text-sm">
          جاري تحميل المقترحات…
        </div>
      ) : suggestions.length === 0 ? (
        <OdooEmptyState
          title="لا توجد مقترحات معلقة حالياً."
          description="عندما يقدم مستشارو التوجيه أساليب دعم وتدخلات جديدة، ستظهر هنا لمراجعتها واعتمادها."
        />
      ) : (
        <div className="space-y-3">
          {suggestions.map((sug) => (
            <div key={sug.id} className="p-5 border border-border rounded-xl bg-card space-y-3 shadow-2xs">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs text-muted-foreground">
                    مستشار #{sug.adviserId} · تاريخ الاقتراح:{' '}
                    {sug.suggestedAt ? new Date(sug.suggestedAt).toLocaleDateString('ar-DZ') : '—'}
                  </span>
                  <h3 className="text-base font-bold text-foreground mt-1">{sug.titleAr}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAcceptSuggestion(sug.id)}
                    className="inline-flex h-8 items-center justify-center rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    قبول وإدراج في الدليل
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeclineConfirmId(sug.id)}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-card px-3 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    رفض المقترح
                  </button>
                </div>
              </div>
              {sug.bodyAr && (
                <p className="text-xs text-muted-foreground leading-relaxed bg-muted/40 p-3 rounded-lg border border-border">
                  {sug.bodyAr}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const notebookTabs = [
    {
      id: 'catalogue',
      label: 'الدليل الرسمي للتشخيصات',
      badge: diagnoses.length,
      content: catalogueContent,
    },
    {
      id: 'suggestions',
      label: 'مقترحات المستشارين',
      badge: suggestions.length,
      content: suggestionsContent,
    },
  ];

  return (
    <div className="space-y-4">
      {/* ControlPanel Header with Search, Filter Chips, View Switcher & Primary Action */}
      <ControlPanel
        title="قائمة التشخيصات الرسمية"
        subtitle="إدارة وتصنيف التشخيصات الرسمية المعتمدة ومراجعة مقترحات مستشاري التوجيه."
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'دليل التشخيصات والدعامات' },
        ]}
        searchPlaceholder="بحث في الدليل الرسمي أو الفئات..."
        searchQuery={search}
        onSearchChange={setSearch}
        filterOptions={filterOptions}
        onFilterToggle={(id) => setCategoryFilter((prev) => (prev === id ? '' : id))}
        groupByOptions={[
          { id: 'category', label: 'الفئة الرئيسية', active: groupByCat },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'category') setGroupByCat((prev) => !prev);
        }}
        activeFilters={categoryFilter ? [{ id: categoryFilter, label: categoryFilter }] : []}
        onFilterRemove={() => setCategoryFilter('')}
        primaryAction={{
          label: '+ تشخيص رسمي جديد',
          onClick: openCreateModal,
        }}
        currentView={currentView}
        onViewChange={(v) => setCurrentView(v as 'list' | 'kanban')}
        availableViews={['list', 'kanban']}
      />

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main Full-Width Odoo Notebook Tabs */}
      <div className="bg-card rounded-xl border border-border p-4 shadow-2xs">
        <OdooNotebook tabs={notebookTabs} defaultTab="catalogue" />
      </div>

      {/* Tag Color Edit Popover */}
      {editingTag && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <OdooTagColorEdit
            tag={editingTag}
            isOpen={true}
            onClose={() => setEditingTag(null)}
            onUpdate={(tag) => {
              if (tag.color !== undefined) {
                setCategoryColors((prev) => ({ ...prev, [tag.label]: tag.color! }));
              }
              setEditingTag(null);
            }}
          />
        </div>
      )}

      {/* Archive Diagnosis Dialog */}
      <OdooConfirmDialog
        open={archiveConfirmId !== null}
        onOpenChange={(open) => !open && setArchiveConfirmId(null)}
        variant="danger"
        title="أرشفة التشخيص"
        description="هل أنت متأكد من رغبتك في أرشفة هذا التشخيص الرسمي؟"
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchiveDiag}
      />

      {/* Decline Suggestion Dialog */}
      <OdooConfirmDialog
        open={declineConfirmId !== null}
        onOpenChange={(open) => !open && setDeclineConfirmId(null)}
        variant="danger"
        title="رفض المقترح"
        description="هل أنت متأكد من رغبتك في رفض هذا المقترح؟ سيتم إشعار المستشار مقدم الاقتراح."
        confirmLabel="تأكيد الرفض"
        onConfirm={handleDeclineSuggestion}
      />

      {/* Create / Edit Diagnosis Modal */}
      {diagModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl lg:max-w-5xl h-[90vh] max-h-[840px] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  {editingId ? '✎' : '+'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-foreground">
                      {editingId ? 'تعديل التشخيص الرسمي' : 'إنشاء تشخيص رسمي جديد'}
                    </h2>
                    {editingId && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-mono font-medium">
                        v{diagnoses.find((d) => d.id === editingId)?.version ?? 1}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {editingId
                      ? 'تحديث بيانات التشخيص وإدارته في الدليل الرسمي للدعم والإرشاد'
                      : 'إضافة تشخيص جديد ومعايير الدعم والإجراءات الملحقة به'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDiagModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveDiag} className="flex flex-col flex-1 overflow-hidden min-h-0">
              {/* Scrollable Body */}
              <div className="px-6 py-6 space-y-6 overflow-y-auto flex-1 min-h-0">
                {/* 1. Basic Info */}
                <OdooGroup title="المعلومات الأساسية للتشخيص" colSpan={2}>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      الفئة الرئيسية <span className="text-destructive">*</span>
                    </label>
                    <OdooInput
                      type="text"
                      required
                      value={categoryAr}
                      onChange={(e) => setCategoryAr(e.target.value)}
                      onClear={() => setCategoryAr('')}
                      placeholder="مثال: صعوبات التعلم"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      عنوان التشخيص <span className="text-destructive">*</span>
                    </label>
                    <OdooInput
                      type="text"
                      required
                      value={titleAr}
                      onChange={(e) => setTitleAr(e.target.value)}
                      onClear={() => setTitleAr('')}
                      placeholder="مثال: صعوبة استيعاب الرياضيات"
                    />
                  </div>
                  <div className="space-y-1.5 col-span-full">
                    <label className="text-xs font-semibold text-foreground">الوصف التفصيلي (اختياري)</label>
                    <OdooTextarea
                      rows={2}
                      value={descriptionAr}
                      onChange={(e) => setDescriptionAr(e.target.value)}
                      onClear={() => setDescriptionAr('')}
                      placeholder="الوصف التفصيلي لحالة التلميذ أو مؤشرات التشخيص..."
                    />
                  </div>
                </OdooGroup>

                <OdooSeparator />

                {/* 2. Supports List */}
                <OdooGroup title="تدابير وأساليب الدعم المقترحة" colSpan={1}>
                  <div className="space-y-3 col-span-full">
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 items-end">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">عنوان الأسلوب أو الإجراء</label>
                        <OdooInput
                          type="text"
                          value={tempSupportTitle}
                          onChange={(e) => setTempSupportTitle(e.target.value)}
                          onClear={() => setTempSupportTitle('')}
                          placeholder="مثال: دروس دعم استدراكي مسائية"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-muted-foreground">التفاصيل والتطبيق (اختياري)</label>
                        <OdooInput
                          type="text"
                          value={tempSupportBody}
                          onChange={(e) => setTempSupportBody(e.target.value)}
                          onClear={() => setTempSupportBody('')}
                          placeholder="التفاصيل وكيفية التطبيق والمتابعة…"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!tempSupportTitle.trim()) return;
                          setSupports([
                            ...supports,
                            {
                              key: `sup-${Date.now()}`,
                              titleAr: tempSupportTitle.trim(),
                              bodyAr: tempSupportBody.trim() || '',
                            },
                          ]);
                          setTempSupportTitle('');
                          setTempSupportBody('');
                        }}
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-semibold hover:bg-muted transition-colors"
                      >
                        + إضافة
                      </button>
                    </div>

                    {supports.length > 0 && (
                      <div className="rounded-xl border border-border bg-muted/20 p-2 space-y-1.5 max-h-44 overflow-y-auto">
                        {supports.map((s, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-xs bg-card p-2.5 rounded-lg border border-border shadow-2xs gap-3"
                          >
                            <div className="leading-snug">
                              <strong className="text-foreground font-medium">{s.titleAr}</strong>
                              {s.bodyAr && (
                                <span className="text-muted-foreground me-2 block sm:inline"> — {s.bodyAr}</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setSupports(supports.filter((_, i) => i !== idx))}
                              className="text-destructive hover:bg-destructive/10 font-bold px-2 py-1 rounded transition-colors shrink-0"
                              title="حذف"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </OdooGroup>

                <OdooSeparator />

                {/* 3. Resource Linking Sections */}
                <OdooGroup title="الموارد والدعامات الملحقة" colSpan={2}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 col-span-full">
                    {/* Student supports */}
                    <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-border/50">
                        <span className="text-xs font-bold text-foreground">دعامات التلميذ</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                          {selectedSupportStudentIds.length} محددة
                        </span>
                      </div>
                      <SearchSelection
                        mode="multiple"
                        variant="dropdown"
                        value={selectedSupportStudentIds}
                        onChange={(vals) => setSelectedSupportStudentIds((vals || []).map(String))}
                        options={availableSupportStudents.map((s) => ({
                          value: String(s.id),
                          label: s.nameAr,
                        }))}
                        placeholder="ابحث واختر من دعامات التلميذ..."
                        searchPlaceholder="بحث في دعامات التلميذ..."
                        emptyText="لا توجد دعامات تلميذ متاحة في النظام"
                        noResultsText="لا توجد نتائج مطابقة للبحث"
                      />
                    </div>

                    {/* Counselor supports */}
                    <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-border/50">
                        <span className="text-xs font-bold text-foreground">دعامات المستشار</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                          {selectedSupportCounselorIds.length} محددة
                        </span>
                      </div>
                      <SearchSelection
                        mode="multiple"
                        variant="dropdown"
                        value={selectedSupportCounselorIds}
                        onChange={(vals) => setSelectedSupportCounselorIds((vals || []).map(String))}
                        options={availableSupportCounselors.map((c) => ({
                          value: String(c.id),
                          label: c.nameAr,
                        }))}
                        placeholder="ابحث واختر من دعامات المستشار..."
                        searchPlaceholder="بحث في دعامات المستشار..."
                        emptyText="لا توجد دعامات مستشار متاحة في النظام"
                        noResultsText="لا توجد نتائج مطابقة للبحث"
                      />
                    </div>

                    {/* Required procedures */}
                    <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-border/50">
                        <span className="text-xs font-bold text-foreground">الإجراءات المطلوبة</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                          {selectedRequiredProcedureIds.length} محددة
                        </span>
                      </div>
                      <SearchSelection
                        mode="multiple"
                        variant="dropdown"
                        value={selectedRequiredProcedureIds}
                        onChange={(vals) => setSelectedRequiredProcedureIds((vals || []).map(String))}
                        options={availableRequiredProcedures.map((p) => ({
                          value: String(p.id),
                          label: p.nameAr,
                        }))}
                        placeholder="ابحث واختر من الإجراءات المطلوبة..."
                        searchPlaceholder="بحث في الإجراءات المطلوبة..."
                        emptyText="لا توجد إجراءات متاحة في النظام"
                        noResultsText="لا توجد نتائج مطابقة للبحث"
                      />
                    </div>

                    {/* Directions */}
                    <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-border/50">
                        <span className="text-xs font-bold text-foreground">التوجيهات</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                          {selectedDirectionShedIds.length} محددة
                        </span>
                      </div>
                      <SearchSelection
                        mode="multiple"
                        variant="dropdown"
                        value={selectedDirectionShedIds}
                        onChange={(vals) => setSelectedDirectionShedIds((vals || []).map(String))}
                        options={availableDirectionSheds.map((d) => ({
                          value: String(d.id),
                          label: d.nameAr,
                        }))}
                        placeholder="ابحث واختر من التوجيهات..."
                        searchPlaceholder="بحث في التوجيهات..."
                        emptyText="لا توجد توجيهات متاحة في النظام"
                        noResultsText="لا توجد نتائج مطابقة للبحث"
                      />
                    </div>
                  </div>
                </OdooGroup>

                <OdooSeparator />

                {/* 4. Legal Procedures & Directions */}
                <OdooGroup title="الإجراءات القانونية والتوجيهات الإرشادية" colSpan={2}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 col-span-full">
                    {/* Legal Procedures */}
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-foreground">الإجراءات والتدابير القانونية</label>
                      <div className="flex gap-2">
                        <OdooInput
                          type="text"
                          value={tempProc}
                          onChange={(e) => setTempProc(e.target.value)}
                          onClear={() => setTempProc('')}
                          placeholder="نص الإجراء القانوني…"
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!tempProc.trim()) return;
                            setLegalProcedures([...legalProcedures, tempProc.trim()]);
                            setTempProc('');
                          }}
                          className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted transition-colors"
                        >
                          + إضافة
                        </button>
                      </div>
                      {legalProcedures.length > 0 && (
                        <ul className="space-y-1.5 max-h-32 overflow-y-auto">
                          {legalProcedures.map((p, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between text-xs bg-muted/40 p-2 rounded-lg border border-border"
                            >
                              <span className="text-foreground">{p}</span>
                              <button
                                type="button"
                                onClick={() => setLegalProcedures(legalProcedures.filter((_, i) => i !== idx))}
                                className="text-destructive hover:bg-destructive/10 font-bold px-1.5 py-0.5 rounded transition-colors"
                                title="حذف"
                              >
                                ×
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Directions */}
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-foreground">التوجيهات والإرشادات التربوية</label>
                      <div className="flex gap-2">
                        <OdooInput
                          type="text"
                          value={tempDir}
                          onChange={(e) => setTempDir(e.target.value)}
                          onClear={() => setTempDir('')}
                          placeholder="التوجيه التربوي…"
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!tempDir.trim()) return;
                            setDirections([...directions, tempDir.trim()]);
                            setTempDir('');
                          }}
                          className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted transition-colors"
                        >
                          + إضافة
                        </button>
                      </div>
                      {directions.length > 0 && (
                        <ul className="space-y-1.5 max-h-32 overflow-y-auto">
                          {directions.map((d, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between text-xs bg-muted/40 p-2 rounded-lg border border-border"
                            >
                              <span className="text-foreground">{d}</span>
                              <button
                                type="button"
                                onClick={() => setDirections(directions.filter((_, i) => i !== idx))}
                                className="text-destructive hover:bg-destructive/10 font-bold px-1.5 py-0.5 rounded transition-colors"
                                title="حذف"
                              >
                                ×
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </OdooGroup>
              </div>

              {/* Pinned Modal Footer */}
              <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <span className="text-xs text-muted-foreground text-center sm:text-start">
                  التشخيصات المعتمدة تنعكس مباشرة في استمارات المقابلات والتحليلات الآلية.
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setDiagModalOpen(false)}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingDiag || !categoryAr.trim() || !titleAr.trim()}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-xs"
                  >
                    {savingDiag ? 'جاري الحفظ…' : editingId ? 'حفظ التعديلات' : 'إنشاء التشخيص'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
