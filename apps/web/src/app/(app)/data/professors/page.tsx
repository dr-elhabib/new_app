'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Award, Edit3, Plus, Upload, UserCheck, Users, UserX } from 'lucide-react';
import {
  type ClassRow,
  FileKind,
  type ImportReport,
  type ProfessorRow,
  type SchoolSlot,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { SlotGrid } from '@/components/SlotGrid';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { OdooAvatar } from '@/components/odoo/widgets';
import {
  OdooBinaryFile,
  OdooMany2ManyCheckboxes,
  OdooMany2ManyTags,
} from '@/components/odoo/inputs';
import { ProfessorFormDialog } from '@/components/professors/ProfessorFormDialog';
import { useSubjects } from '@/lib/curriculum-data';
import { useSession } from '@/lib/session';
import { useUrlParam } from '@/lib/use-url-param';
import { classesService } from '@/services/classes.service';
import { filesService } from '@/services/files.service';
import { importsService } from '@/services/imports.service';
import { professorsService } from '@/services/professors.service';

const PROF_PAGE_SIZE = 25;

const PROF_QUICK_FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'ACTIVE', label: 'النشطون فقط' },
  { id: 'INACTIVE', label: 'غير النشطين' },
] as const;

const PROF_SORT_OPTIONS = [
  { value: 'fullName:asc', label: 'الاسم (أ-ي)' },
  { value: 'fullName:desc', label: 'الاسم (ي-أ)' },
  { value: 'subjectCode:asc', label: 'المادة (أ-ي)' },
] as const;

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
    const listParams = {
      limit: 50,
      subject: selectedSubject || undefined,
      active: activeFilter === 'ACTIVE' ? true : activeFilter === 'INACTIVE' ? false : undefined,
      q,
      sortBy,
      sortOrder,
    };

    const timer = setTimeout(() => {
      Promise.all([
        professorsService.list(listParams).then((res) => res.items),
        classesService.list().catch((): ClassRow[] => []),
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
      await professorsService.patch(prof.id, { isCoordinator: !prof.isCoordinator });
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
      await professorsService.patch(prof.id, { isActive: !prof.isActive });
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
      await professorsService.patch(slotModalProf.id, { freeSlots: currentSlots });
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
      await professorsService.assignClasses(assignModalProf.id, { classIds: selectedClassIds });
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

    try {
      const uploaded = await filesService.upload(selectedFile, FileKind.SPREADSHEET);
      const report = await importsService.check('PROFESSORS', { fileId: uploaded.id });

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
      await importsService.commit('PROFESSORS', { fileId: checkReport.fileId });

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

  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [q, selectedSubject, activeFilter, sortBy, sortOrder]);

  const paginatedProfessors = useMemo(() => {
    const start = (page - 1) * PROF_PAGE_SIZE;
    return professors.slice(start, start + PROF_PAGE_SIZE);
  }, [professors, page]);

  const columns: ListPageColumn<ProfessorRow>[] = [
    {
      key: 'fullName',
      label: 'الاسم واللقب',
      sortable: true,
      render: (prof) => (
        <div className="flex items-center gap-3">
          <OdooAvatar name={prof.fullName} size="sm" />
          <div>
            <span className="font-medium text-slate-900 block">{prof.fullName}</span>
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
      render: (prof) => (
        <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
          {prof.subjectNameAr || prof.subjectCode}
        </span>
      ),
    },
    {
      key: 'classCodes',
      label: 'الأقسام المسندة',
      render: (prof) => (
        <div className="max-w-xs">
          {prof.classCodes.length === 0 ? (
            <span className="text-xs text-slate-400">غير مسند</span>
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
      render: (prof) => (
        <button
          type="button"
          onClick={() => openSlotModal(prof)}
          className="text-xs text-blue-600 hover:underline font-medium"
        >
          {prof.freeSlots && prof.freeSlots.length > 0 ? (
            <span className="tabular-nums">{prof.freeSlots.length} فترات شاغرة</span>
          ) : (
            'تحديد الساعات الشاغرة'
          )}
        </button>
      ),
    },
    {
      key: 'contact',
      label: 'الاتصال',
      render: (prof) =>
        prof.phone || prof.email ? (
          <div className="text-xs text-slate-500 space-y-0.5">
            {prof.phone && <div>{prof.phone}</div>}
            {prof.email && <div>{prof.email}</div>}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: 'isActive',
      label: 'الحالة',
      sortable: true,
      render: (prof) => (
        <StatusBadge status={prof.isActive ? 'success' : 'muted'}>
          {prof.isActive ? 'نشط' : 'غير نشط'}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (prof) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            icon: <Edit3 className="size-3 text-slate-400" />,
            onClick: () => {
              setEditingProf(prof);
              setFormModalOpen(true);
            },
          }}
          menuItems={[
            {
              label: 'تعديل الإسناد',
              onClick: () => openAssignModal(prof),
            },
            {
              label: prof.isCoordinator ? 'إلغاء التنسيق' : 'تعيين كمنسق',
              onClick: () => toggleCoordinator(prof),
            },
            {
              label: prof.isActive ? 'تعطيل' : 'تفعيل',
              variant: prof.isActive ? 'danger' : 'default',
              onClick: () => toggleActive(prof),
            },
          ]}
        />
      ),
    },
  ];

  const handleViewChange = (v: OdooViewType) => {
    setView(v);
    setViewParam(v);
  };

  const subjectFilterItems =
    dbSubjects.length > 0
      ? dbSubjects.map((s) => ({ id: s.code, label: s.nameAr }))
      : uniqueSubjects.map((s) => ({ id: s, label: s }));

  const activeCount = professors.filter((p) => p.isActive).length;
  const inactiveCount = professors.filter((p) => !p.isActive).length;
  const coordinatorsCount = professors.filter((p) => p.isCoordinator).length;

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'تسجيل بيانات' }, { label: 'الأساتذة والمواد' }]}
        title="الأساتذة والمواد"
        subtitle="إدارة أساتذة المؤسسة، الساعات الشاغرة وإسناد المواد"
        actions={
          <>
            <Link
              href="/data/classes"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              الأقسام التربوية
            </Link>
            <button
              type="button"
              onClick={() => {
                setImportModalOpen(true);
                setSelectedFile(null);
                setCheckReport(null);
                setImportError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              <Upload className="size-3.5 text-slate-500" />
              استيراد قائمة الأساتذة
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingProf(null);
                setFormModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Plus className="size-3.5" />
              إضافة أستاذ
            </button>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي الأساتذة"
          value={professors.length}
          loading={loading}
          tone="slate"
          active={activeFilter === 'ALL'}
          onClick={() => setActiveFilter('ALL')}
          icon={<Users className="size-4" />}
        />
        <ListPage.KpiCard
          label="النشطون"
          value={activeCount}
          loading={loading}
          tone="emerald"
          active={activeFilter === 'ACTIVE'}
          onClick={() => setActiveFilter(activeFilter === 'ACTIVE' ? 'ALL' : 'ACTIVE')}
          icon={<UserCheck className="size-4" />}
        />
        <ListPage.KpiCard
          label="منسقو المواد"
          value={coordinatorsCount}
          loading={loading}
          tone="amber"
          icon={<Award className="size-4" />}
        />
        <ListPage.KpiCard
          label="غير النشطين"
          value={inactiveCount}
          loading={loading}
          tone="rose"
          active={activeFilter === 'INACTIVE'}
          onClick={() => setActiveFilter(activeFilter === 'INACTIVE' ? 'ALL' : 'INACTIVE')}
          icon={<UserX className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={q}
          onSearchChange={(val) => setQ(val)}
          searchPlaceholder="بحث بالاسم أو المادة…"
          quickFilters={PROF_QUICK_FILTERS}
          activeQuickFilter={activeFilter}
          onQuickFilterChange={(id) => setActiveFilter(id)}
          filtersSlot={
            subjectFilterItems.length > 0 ? (
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                aria-label="تصفية حسب المادة"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs focus:outline-none focus:ring-1 focus:ring-slate-400"
              >
                <option value="">كل المواد</option>
                {subjectFilterItems.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            ) : null
          }
          sortOptions={PROF_SORT_OPTIONS}
          sortValue={`${sortBy}:${sortOrder}`}
          onSortChange={(val) => {
            const [field, dir] = val.split(':') as [string, 'asc' | 'desc'];
            setSortBy(field);
            setSortOrder(dir);
          }}
          viewMode={view}
          onViewModeChange={handleViewChange}
          availableViews={['list', 'kanban']}
        />

        {view === 'kanban' ? (
          <ListPage.Kanban
            items={paginatedProfessors}
            getItemKey={(p) => p.id}
            loading={loading}
            loadingMessage="جاري تحميل قائمة الأساتذة…"
            emptyMessage="لا يوجد أساتذة مسجلين في هذا الموسم."
            renderCard={(prof) => (
              <div className="p-4 border border-slate-200/80 rounded-xl bg-white space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <OdooAvatar name={prof.fullName} size="sm" />
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{prof.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {prof.subjectNameAr || prof.subjectCode}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={prof.isActive ? 'success' : 'muted'}>
                    {prof.isActive ? 'نشط' : 'غير نشط'}
                  </StatusBadge>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-500">
                    {prof.classCodes.length} أقسام مسندة
                  </span>
                  <button
                    type="button"
                    onClick={() => openAssignModal(prof)}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    تعديل الإسناد
                  </button>
                </div>
              </div>
            )}
          />
        ) : (
          <ListPage.Table
            columns={columns}
            items={paginatedProfessors}
            getRowKey={(p) => p.id}
            loading={loading}
            loadingMessage="جاري تحميل قائمة الأساتذة…"
            emptyMessage="لا يوجد أساتذة مسجلين في هذا الموسم."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key, direction) => {
              setSortBy(key);
              setSortOrder(direction);
            }}
          />
        )}

        <ListPage.Pagination
          page={page}
          limit={PROF_PAGE_SIZE}
          total={professors.length}
          onPageChange={setPage}
        />
      </ListPage.Card>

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
    </ListPage>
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
