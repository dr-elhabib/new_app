'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { type ClassRow, type ImportReport, type ProfessorRow, type SchoolSlot, formatClassCodeAr } from '@oriachad/shared';
import { SlotGrid } from '@/components/SlotGrid';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooAvatar } from '@/components/odoo/widgets';
import {
  OdooBinaryFile,
  OdooEmptyState,
  OdooMany2ManyCheckboxes,
  OdooMany2ManyTags,
} from '@/components/odoo/inputs';
import { ProfessorFormDialog } from '@/components/professors/ProfessorFormDialog';
import { useSubjects } from '@/lib/curriculum-data';
import { useSession } from '@/lib/session';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

type ProfessorListItem = Omit<ProfessorRow, 'id'> & { id: string };

function ProfessorsContent() {
  const [professors, setProfessors] = useState<ProfessorRow[]>([]);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // URL-driven filters
  const [q, setQ] = useUrlParam('q');
  const [selectedSubject, setSelectedSubject] = useUrlParam('subject');
  const [activeFilter, setActiveFilter] = useUrlParam('active', 'ALL');
  const [viewParam, setViewParam] = useUrlParam('view', 'list');
  const [view, setView] = useState<OdooViewType>((viewParam as OdooViewType) || 'list');

  // User session
  const { session } = useSession();

  // Add / Edit Professor Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProf, setEditingProf] = useState<ProfessorRow | null>(null);

  // Subjects from database based on establishment type
  const { subjects: dbSubjects } = useSubjects({
    schoolType: session?.user?.schoolType,
  });

  // Import modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Free slots modal
  const [slotModalProf, setSlotModalProf] = useState<ProfessorRow | null>(null);
  const [currentSlots, setCurrentSlots] = useState<SchoolSlot[]>([]);
  const [savingSlots, setSavingSlots] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState<string>('fullName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Assignment modal
  const [assignModalProf, setAssignModalProf] = useState<ProfessorRow | null>(null);
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([]);
  const [savingAssignments, setSavingAssignments] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set('limit', '50');
    if (selectedSubject) params.set('subject', selectedSubject);
    if (activeFilter === 'ACTIVE') params.set('active', 'true');
    if (activeFilter === 'INACTIVE') params.set('active', 'false');
    if (q.trim()) params.set('q', q.trim());
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);

    const timer = setTimeout(() => {
      Promise.all([
        apiFetch<any>(`/professors?${params}`).then((res) =>
          Array.isArray(res) ? res : res?.items ?? [],
        ),
        apiFetch<ClassRow[]>('/classes').catch(() => [] as ClassRow[]),
      ])
        .then(([profs, cls]) => {
          setProfessors(profs);
          setClassesList(cls);
        })
        .catch((err: unknown) => {
          setMsg({
            type: 'err',
            text: err instanceof Error ? err.message : 'فشل تحميل بيانات الأساتذة.',
          });
        })
        .finally(() => setLoading(false));
    }, q.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [selectedSubject, activeFilter, q, sortBy, sortOrder, refreshKey]);

  // Toggle coordinator
  const toggleCoordinator = async (prof: ProfessorRow) => {
    try {
      await apiFetch<ProfessorRow>(`/professors/${prof.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCoordinator: !prof.isCoordinator }),
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث صفة منسق المادة.',
      });
    }
  };

  // Toggle active status
  const toggleActive = async (prof: ProfessorRow) => {
    try {
      await apiFetch<ProfessorRow>(`/professors/${prof.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !prof.isActive }),
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث الحالة النشطة للأستاذ.',
      });
    }
  };

  // Free slots handlers
  const openSlotModal = (prof: ProfessorRow) => {
    setSlotModalProf(prof);
    setCurrentSlots(prof.freeSlots ?? []);
  };

  const saveFreeSlots = async () => {
    if (!slotModalProf) return;
    setSavingSlots(true);
    try {
      await apiFetch<ProfessorRow>(`/professors/${slotModalProf.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ freeSlots: currentSlots }),
      });
      setSlotModalProf(null);
      setMsg({ type: 'ok', text: 'تم حفظ الساعات الشاغرة بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ الساعات الشاغرة.',
      });
    } finally {
      setSavingSlots(false);
    }
  };

  // Assignment handlers
  const openAssignModal = (prof: ProfessorRow) => {
    setAssignModalProf(prof);
    setAssignError(null);
    const assignedIds = classesList
      .filter((c) => prof.classCodes.includes(c.code))
      .map((c) => c.id);
    setSelectedClassIds(assignedIds);
  };

  const saveAssignments = async () => {
    if (!assignModalProf) return;
    setSavingAssignments(true);
    setAssignError(null);
    try {
      await apiFetch<ProfessorRow>(`/professors/${assignModalProf.id}/assignments`, {
        method: 'PUT',
        body: JSON.stringify({ classIds: selectedClassIds }),
      });
      setAssignModalProf(null);
      setMsg({ type: 'ok', text: 'تم تحديث الإسناد التربوي بنجاح.' });
      loadData();
    } catch (err: unknown) {
      const errorObj = err as { code?: string; details?: { classId?: number } };
      if (errorObj?.code === 'CONFLICT') {
        const conflictClassId = errorObj?.details?.classId;
        const cls = classesList.find((c) => c.id === conflictClassId);
        setAssignError(
          `القسم ${cls ? formatClassCodeAr(cls.code) : conflictClassId} مسند بالفعل لأستاذ آخر في نفس المادة لهذا الموسم.`,
        );
      } else {
        setAssignError(err instanceof Error ? err.message : 'فشل حفظ الإسناد التربوي.');
      }
    } finally {
      setSavingAssignments(false);
    }
  };

  // Import handlers
  const handleCheckFile = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setImportError(null);
    setCheckReport(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const uploadRes = await apiFetch<{ id: string }>('/files?kind=SPREADSHEET', {
        method: 'POST',
        body: formData,
      });

      const report = await apiFetch<ImportReport>('/imports/PROFESSORS/check', {
        method: 'POST',
        body: JSON.stringify({ fileId: uploadRes.id }),
      });

      setCheckReport(report);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل فحص ملف الأساتذة.');
    } finally {
      setUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!checkReport) return;
    setCommitting(true);
    setImportError(null);

    try {
      await apiFetch('/imports/PROFESSORS/commit', {
        method: 'POST',
        body: JSON.stringify({ fileId: checkReport.fileId }),
      });

      setImportModalOpen(false);
      setSelectedFile(null);
      setCheckReport(null);
      setMsg({ type: 'ok', text: 'تم استيراد قائمة الأساتذة والإسناد بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل تأكيد الاستيراد.');
    } finally {
      setCommitting(false);
    }
  };

  // Extract unique subjects
  const subjectsMap = new Map<string, ProfessorRow[]>();
  for (const prof of professors) {
    const list = subjectsMap.get(prof.subjectCode) ?? [];
    list.push(prof);
    subjectsMap.set(prof.subjectCode, list);
  }
  const uniqueSubjects = Array.from(subjectsMap.keys()).sort();

  const columns: OdooListColumn<ProfessorListItem>[] = [
    {
      key: 'fullName',
      label: 'الاسم واللقب',
      sortable: true,
      render: (_val, prof) => (
        <div className="flex items-center gap-3">
          <OdooAvatar name={prof.fullName} size="sm" />
          <div>
            <span className="font-medium text-foreground block">{prof.fullName}</span>
            {prof.isCoordinator && (
              <span className="text-xs text-amber-700 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 font-medium inline-block mt-0.5">
                منسق المادة ★
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'subjectCode',
      label: 'المادة',
      sortable: true,
      render: (_val, prof) => (
        <span className="inline-block rounded-md bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">
          {prof.subjectNameAr || prof.subjectCode}
        </span>
      ),
    },
    {
      key: 'classCodes',
      label: 'الأقسام المسندة',
      render: (_val, prof) => (
        <div className="max-w-xs">
          {prof.classCodes.length === 0 ? (
            <span className="text-xs text-muted-foreground">غير مسند</span>
          ) : (
            <OdooMany2ManyTags
              tags={prof.classCodes.map((code) => ({
                id: code,
                label: formatClassCodeAr(code),
                color: 2,
              }))}
              readOnly
            />
          )}
        </div>
      ),
    },
    {
      key: 'freeSlots',
      label: 'الساعات الشاغرة',
      render: (_val, prof) => {
        const original = professors.find((p) => p.id === Number(prof.id)) ?? (prof as unknown as ProfessorRow);
        return (
          <button
            type="button"
            onClick={() => openSlotModal(original)}
            className="text-xs text-primary hover:underline font-medium"
          >
            {prof.freeSlots && prof.freeSlots.length > 0 ? (
              <span className="tabular-nums">{prof.freeSlots.length} فترات شاغرة</span>
            ) : (
              'تحديد الساعات الشاغرة'
            )}
          </button>
        );
      },
    },
    {
      key: 'contact',
      label: 'الاتصال',
      render: (_val, prof) =>
        prof.phone || prof.email ? (
          <div className="text-xs text-muted-foreground space-y-0.5">
            {prof.phone && <div>{prof.phone}</div>}
            {prof.email && <div>{prof.email}</div>}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'isActive',
      label: 'الحالة',
      sortable: true,
      render: (_val, prof) => (
        <StatusBadge status={prof.isActive ? 'success' : 'muted'}>
          {prof.isActive ? 'نشط' : 'غير نشط'}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, prof) => {
        const original = professors.find((p) => p.id === Number(prof.id)) ?? (prof as unknown as ProfessorRow);
        return (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingProf(original);
                setFormModalOpen(true);
              }}
              className="text-xs font-semibold text-slate-900 hover:text-slate-700 dark:text-slate-200"
            >
              تعديل
            </Button>
            <span className="text-border">|</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openAssignModal(original)}
              className="text-xs text-primary hover:text-primary"
            >
              تعديل الإسناد
            </Button>
            <span className="text-border">|</span>
            <button
              type="button"
              onClick={() => toggleCoordinator(original)}
              className={`text-xs px-2 py-0.5 rounded font-medium transition-colors ${
                prof.isCoordinator
                  ? 'bg-amber-500/10 text-amber-800 border border-amber-500/20'
                  : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {prof.isCoordinator ? 'إلغاء التنسيق' : 'تعيين كمنسق'}
            </button>
            <span className="text-border">|</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => toggleActive(original)}
              className={`text-xs ${
                prof.isActive
                  ? 'text-destructive hover:text-destructive'
                  : 'text-emerald-700 hover:text-emerald-800'
              }`}
            >
              {prof.isActive ? 'تعطيل' : 'تفعيل'}
            </Button>
          </div>
        );
      },
    },
  ];

  const handleViewChange = (v: OdooViewType) => {
    setView(v);
    setViewParam(v);
  };

  const filterOptions = [
    { id: 'ACTIVE', label: 'النشطون فقط', active: activeFilter === 'ACTIVE' },
    { id: 'INACTIVE', label: 'غير النشطين', active: activeFilter === 'INACTIVE' },
  ];

  const subjectFilterItems = dbSubjects.length > 0
    ? dbSubjects.map((s) => ({ id: s.code, label: s.nameAr }))
    : uniqueSubjects.map((s) => ({ id: s, label: s }));

  const groupByOptions = subjectFilterItems.map((s) => ({
    id: s.id,
    label: s.label,
    active: selectedSubject === s.id,
  }));

  const activeFilters = [
    ...(activeFilter !== 'ALL'
      ? [{ id: activeFilter, label: activeFilter === 'ACTIVE' ? 'النشطون فقط' : 'غير النشطين' }]
      : []),
    ...(selectedSubject
      ? [
          {
            id: `subject:${selectedSubject}`,
            label: `المادة: ${subjectFilterItems.find((s) => s.id === selectedSubject)?.label || selectedSubject}`,
          },
        ]
      : []),
  ];

  const handleFilterToggle = (id: string) => {
    setActiveFilter(activeFilter === id ? 'ALL' : id);
  };

  const handleGroupByToggle = (id: string) => {
    setSelectedSubject(selectedSubject === id ? '' : id);
  };

  const handleFilterRemove = (id: string) => {
    if (id === 'ACTIVE' || id === 'INACTIVE') {
      setActiveFilter('ALL');
    } else if (id.startsWith('subject:')) {
      setSelectedSubject('');
    }
  };


  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[
          { label: 'تسجيل بيانات', href: '/data/professors' },
          { label: 'الأساتذة والمواد' },
        ]}
        title="الأساتذة والمواد"
        subtitle="إدارة أساتذة المؤسسة، الساعات الشاغرة وإسناد المواد"
        searchQuery={q}
        onSearchChange={(val) => setQ(val)}
        searchPlaceholder="بحث بالاسم أو المادة…"
        currentView={view}
        onViewChange={handleViewChange}
        availableViews={['list']}
        primaryAction={{
          label: 'إضافة أستاذ',
          onClick: () => {
            setEditingProf(null);
            setFormModalOpen(true);
          },
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setImportModalOpen(true);
                setSelectedFile(null);
                setCheckReport(null);
                setImportError(null);
              }}
              className="text-xs"
            >
              استيراد قائمة الأساتذة
            </Button>
            <Link
              href="/data/classes"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
            >
              الأقسام التربوية
            </Link>
          </div>
        }
        filterOptions={filterOptions}
        onFilterToggle={handleFilterToggle}
        groupByOptions={groupByOptions}
        onGroupByToggle={handleGroupByToggle}
        activeFilters={activeFilters}
        onFilterRemove={handleFilterRemove}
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

      <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
        {loading ? (
          <div className="space-y-4 rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : professors.length === 0 ? (
          <OdooEmptyState
            title="لا يوجد أساتذة مسجلين في هذا الموسم."
            description="يمكنك استيراد الأساتذة عبر ملف إكسل من منصة الرقمنة."
            actionLabel="استيراد الأساتذة"
            onAction={() => {
              setImportModalOpen(true);
              setSelectedFile(null);
              setCheckReport(null);
              setImportError(null);
            }}
          />
        ) : (
          <OdooListView<ProfessorListItem>
            columns={columns}
            data={professors.map((p) => ({ ...p, id: String(p.id) }))}
            onSort={(key, direction) => {
              setSortBy(key);
              setSortOrder(direction);
            }}
            emptyMessage="لا يوجد أساتذة مسجلين في هذا الموسم."
          />
        )}
      </div>

      {/* Free Slots Modal */}
      {slotModalProf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  الساعات الشاغرة للأستاذ: {slotModalProf.fullName}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  حدد الفترات الزمنية الأسبوعية التي يكون فيها الأستاذ متاحاً لمقابلات التوجيه أو التنسيق.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlotModalProf(null)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              <SlotGrid value={currentSlots} onChange={setCurrentSlots} />
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSlotModalProf(null)}
              >
                إلغاء
              </Button>
              <Button type="button" size="sm" disabled={savingSlots} onClick={saveFreeSlots}>
                {savingSlots ? 'جاري الحفظ…' : 'حفظ التغييرات'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {assignModalProf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  إسناد الأقسام للأستاذ: {assignModalProf.fullName}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  المادة: <strong>{assignModalProf.subjectCode}</strong>. اختر الأقسام التي يدرّسها هذا الأستاذ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalProf(null)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              {assignError && (
                <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-xs font-medium">
                  {assignError}
                </div>
              )}

              <div className="border border-border rounded-xl p-3 bg-muted/10">
                <OdooMany2ManyCheckboxes
                  options={classesList.map((cls) => ({
                    value: String(cls.id),
                    label: formatClassCodeAr(cls.code),
                    description: `${cls.headcount} تلميذ`,
                  }))}
                  selectedValues={selectedClassIds.map(String)}
                  onChange={(vals) => setSelectedClassIds(vals.map(Number))}
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAssignModalProf(null)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingAssignments}
                onClick={saveAssignments}
              >
                {savingAssignments ? 'جاري الحفظ…' : 'حفظ الإسناد'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  استيراد قائمة الأساتذة والإسناد
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  قم برفع ملف Excel (.xlsx) الخاص بقائمة الأساتذة والإسناد التربوي المستخرج من الرقمنة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1.5 rounded-lg hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              {importError && (
                <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-xs font-medium">
                  {importError}
                </div>
              )}

              {!checkReport ? (
                <div className="space-y-4">
                  <OdooBinaryFile
                    filename={selectedFile?.name}
                    sizeBytes={selectedFile?.size}
                    accept=".xlsx,.xls"
                    onUpload={(file) => setSelectedFile(file)}
                    onClear={() => setSelectedFile(null)}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-muted/50 p-2.5 rounded-lg border border-border">
                      <div className="text-xs text-muted-foreground">إجمالي الصفوف</div>
                      <div className="text-base font-bold tabular-nums text-foreground">
                        {checkReport.totalRows}
                      </div>
                    </div>
                    <div className="bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/20">
                      <div className="text-xs text-emerald-700">صالحة</div>
                      <div className="text-base font-bold tabular-nums text-emerald-800">
                        {checkReport.validRows}
                      </div>
                    </div>
                    <div className="bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                      <div className="text-xs text-amber-700">ملاحظات</div>
                      <div className="text-base font-bold tabular-nums text-amber-800">
                        {checkReport.issues.length}
                      </div>
                    </div>
                  </div>

                  {checkReport.issues.length > 0 && (
                    <div className="p-3 bg-muted/60 border border-border rounded-lg text-xs max-h-36 overflow-y-auto space-y-1">
                      <div className="font-semibold text-foreground">ملاحظات الفحص:</div>
                      <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                        {checkReport.issues.map((i, idx) => (
                          <li key={idx}>
                            صف {i.row}: {i.code} {i.value ? `(${i.value})` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pinned Footer */}
            <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-between items-center shrink-0">
              {!checkReport ? (
                <div className="flex justify-end gap-2 w-full">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setImportModalOpen(false)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!selectedFile || uploading}
                    onClick={handleCheckFile}
                  >
                    {uploading ? 'جاري الفحص…' : 'فحص الملف'}
                  </Button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckReport(null);
                      setSelectedFile(null);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground font-medium"
                  >
                    ← اختيار ملف آخر
                  </button>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setImportModalOpen(false)}
                    >
                      إلغاء
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!checkReport.canCommit || committing}
                      onClick={handleCommit}
                    >
                      {committing ? 'جاري الحفظ…' : 'تأكيد واستيراد'}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Professor Add / Edit Form Modal */}
      <ProfessorFormDialog
        open={formModalOpen}
        onOpenChange={setFormModalOpen}
        initialData={editingProf}
        classesList={classesList}
        establishmentType={session?.user?.schoolType}
        onSuccess={loadData}
      />
    </div>
  );
}

export default function ProfessorsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <ProfessorsContent />
    </Suspense>
  );
}
