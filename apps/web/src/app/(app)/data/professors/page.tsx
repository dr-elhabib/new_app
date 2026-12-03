'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { Award, Clock, Copy, Pencil, Plus, Upload, UserCheck, Users } from 'lucide-react';
import {
  type ClassRow,
  FileKind,
  type ImportReport,
  type ProfessorRow,
  type SchoolSlot,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { SlotGrid } from '@/components/SlotGrid';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { OdooAvatar, OdooConfirmDialog } from '@/components/odoo/widgets';
import { OdooBinaryFile } from '@/components/odoo/inputs';
import { ProfessorFormDialog } from '@/components/professors/ProfessorFormDialog';
import { useSession } from '@/lib/session';
import { useUrlParam } from '@/lib/use-url-param';
import { classesService } from '@/services/classes.service';
import { filesService } from '@/services/files.service';
import { importsService } from '@/services/imports.service';
import { professorsService } from '@/services/professors.service';

const PROF_PAGE_SIZE = 25;

type ProfKpiFilter = 'ALL' | 'ACTIVE' | 'COORDINATORS' | 'NO_SLOTS';

function ProfessorsContent() {
  const [professors, setProfessors] = useState<ProfessorRow[]>([]);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // URL-driven filters
  const [q, setQ] = useUrlParam('q');
  const [selectedSubject, setSelectedSubject] = useUrlParam('subject');
  const [activeFilter] = useUrlParam('active', 'ALL');
  const [viewParam, setViewParam] = useUrlParam('view', 'list');
  const [view, setView] = useState<OdooViewType>((viewParam as OdooViewType) || 'list');

  // User session
  const { session } = useSession();

  // Add / Edit Professor Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProf, setEditingProf] = useState<ProfessorRow | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<ProfessorRow | null>(null);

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

  // Toggle active status
  const setProfessorActive = async (prof: ProfessorRow, isActive: boolean) => {
    try {
      await professorsService.patch(prof.id, { isActive });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث الحالة النشطة للأستاذ.',
      });
    }
  };

  const toggleActive = (prof: ProfessorRow) => {
    if (prof.isActive) {
      setDeactivateTarget(prof);
      return;
    }
    void setProfessorActive(prof, true);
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
  const [kpiFilter, setKpiFilter] = useState<ProfKpiFilter>('ALL');
  const [groupBySubject, setGroupBySubject] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [q, selectedSubject, activeFilter, kpiFilter, sortBy, sortOrder]);

  const filteredProfessors = useMemo(() => {
    return professors.filter((prof) => {
      if (kpiFilter === 'ACTIVE' && !prof.isActive) return false;
      if (kpiFilter === 'COORDINATORS' && !prof.isCoordinator) return false;
      if (kpiFilter === 'NO_SLOTS' && prof.freeSlots && prof.freeSlots.length > 0) return false;
      return true;
    });
  }, [professors, kpiFilter]);

  const paginatedProfessors = useMemo(() => {
    if (groupBySubject) return filteredProfessors;
    const start = (page - 1) * PROF_PAGE_SIZE;
    return filteredProfessors.slice(start, start + PROF_PAGE_SIZE);
  }, [filteredProfessors, page, groupBySubject]);

  const groupedBySubject = useMemo<ListPageGroup<ProfessorRow>[] | undefined>(() => {
    if (!groupBySubject) return undefined;
    const map = new Map<string, { label: string; items: ProfessorRow[] }>();
    for (const prof of filteredProfessors) {
      const code = prof.subjectCode || 'OTHER';
      const label = prof.subjectNameAr || code;
      const existing = map.get(code);
      if (existing) existing.items.push(prof);
      else map.set(code, { label, items: [prof] });
    }
    return Array.from(map.entries()).map(([code, g]) => ({
      key: code,
      badge: code,
      label: g.label,
      items: g.items,
    }));
  }, [groupBySubject, filteredProfessors]);

  const subjectQuickFilters = useMemo(
    () => [
      { id: '', label: 'الكل' },
      ...uniqueSubjects.map((code) => ({ id: code, label: code })),
    ],
    [uniqueSubjects],
  );

  const columns: ListPageColumn<ProfessorRow>[] = [
    {
      key: 'fullName',
      label: 'الاسم واللقب',
      sortable: true,
      render: (prof) => (
        <div className="flex items-center gap-3">
          <OdooAvatar name={prof.fullName} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 text-xs sm:text-sm">{prof.fullName}</span>
              {prof.isCoordinator && (
                <span className="text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/80 font-semibold inline-flex items-center gap-1">
                  منسق المادة ★
                </span>
              )}
            </div>
            {prof.email && <div className="text-[11px] text-slate-400 mt-0.5">{prof.email}</div>}
          </div>
        </div>
      ),
    },
    {
      key: 'subjectCode',
      label: 'المادة',
      sortable: true,
      render: (prof) => (
        <div className="inline-flex flex-col items-start gap-0.5">
          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800">
            {prof.subjectCode}
          </span>
          <span className="text-[11px] text-slate-500">
            {prof.subjectNameAr || prof.subjectCode}
          </span>
        </div>
      ),
    },
    {
      key: 'classCodes',
      label: 'الأقسام المسندة',
      render: (prof) => {
        if (prof.classCodes.length === 0) {
          return <span className="text-xs text-slate-400">غير مسند</span>;
        }
        const visible = prof.classCodes.slice(0, 2);
        const restCount = prof.classCodes.length - visible.length;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {visible.map((code) => (
              <span
                key={code}
                className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                {formatClassCodeAr(code)}
              </span>
            ))}
            {restCount > 0 && (
              <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                +{restCount} أقسام
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'freeSlots',
      label: 'الساعات الشاغرة',
      render: (prof) => {
        const count = prof.freeSlots?.length ?? 0;
        return count > 0 ? (
          <button
            type="button"
            onClick={() => openSlotModal(prof)}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100/70 transition-colors tabular-nums"
          >
            <Clock aria-hidden="true" className="size-3" />
            <span>{count} فترات شاغرة</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openSlotModal(prof)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:border-slate-400 hover:text-slate-700 transition-colors"
          >
            <span>+ تحديد الفترات</span>
          </button>
        );
      },
    },
    {
      key: 'contact',
      label: 'الاتصال',
      render: (prof) =>
        prof.phone ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 tabular-nums" dir="ltr">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(prof.phone ?? '');
                setMsg({ type: 'ok', text: 'تم نسخ رقم الهاتف.' });
              }}
              aria-label="نسخ رقم الهاتف"
              className="text-slate-400 hover:text-slate-700 transition-colors"
            >
              <Copy aria-hidden="true" className="size-3.5" />
            </button>
            <span>{prof.phone}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingProf(prof);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center rounded-lg border border-dashed border-slate-200 px-2.5 py-1 text-[11px] text-slate-400 hover:border-slate-300 hover:text-slate-600 transition-colors"
          >
            إضافة رقم
          </button>
        ),
    },
    {
      key: 'isActive',
      label: 'الحالة',
      sortable: true,
      render: (prof) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
            prof.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              : 'bg-rose-50 text-rose-700 border-rose-200/80'
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${prof.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`}
          />
          <span>{prof.isActive ? 'نشط' : 'معطل'}</span>
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (prof) => (
        <ListPage.RowActions
          primary={{
            label: 'تعديل',
            icon: <Pencil className="size-3 text-slate-400" />,
            onClick: () => {
              setEditingProf(prof);
              setFormModalOpen(true);
            },
          }}
          menuItems={[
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

  const activeCount = professors.filter((p) => p.isActive).length;
  const coordinatorsCount = professors.filter((p) => p.isCoordinator).length;
  const noSlotsCount = professors.filter((p) => !p.freeSlots || p.freeSlots.length === 0).length;

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'تسجيل بيانات' }, { label: 'الأساتذة والمواد' }]}
        title="الأساتذة والمواد"
        subtitle="إدارة أساتذة المؤسسة، الساعات الشاغرة وإسناد المواد"
        actions={
          <>
            <Link
              href={studioUrl('stats-professors-mains', '/statistics/professors/mains', 'إحصائيات الأساتذة', '/data/professors')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              طباعة
            </Link>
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
          active={kpiFilter === 'ALL'}
          onClick={() => setKpiFilter('ALL')}
          badge={
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-50 border border-slate-200/60 px-2 py-0.5 rounded-md">
              <span className="size-1.5 rounded-full bg-blue-500" />
              الكل
            </span>
          }
          icon={<Users className="size-4" />}
        />
        <ListPage.KpiCard
          label="الأساتذة النشطون"
          value={activeCount}
          loading={loading}
          tone="emerald"
          active={kpiFilter === 'ACTIVE'}
          onClick={() => setKpiFilter(kpiFilter === 'ACTIVE' ? 'ALL' : 'ACTIVE')}
          icon={<UserCheck className="size-4" />}
        />
        <ListPage.KpiCard
          label="منسقو المواد"
          value={coordinatorsCount}
          loading={loading}
          tone="amber"
          active={kpiFilter === 'COORDINATORS'}
          onClick={() =>
            setKpiFilter(kpiFilter === 'COORDINATORS' ? 'ALL' : 'COORDINATORS')
          }
          icon={<Award className="size-4" />}
        />
        <ListPage.KpiCard
          label="ساعات شاغرة غير محددة"
          value={noSlotsCount}
          loading={loading}
          tone="rose"
          active={kpiFilter === 'NO_SLOTS'}
          onClick={() => setKpiFilter(kpiFilter === 'NO_SLOTS' ? 'ALL' : 'NO_SLOTS')}
          icon={<Clock className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={q}
          onSearchChange={(val) => setQ(val)}
          searchPlaceholder="بحث بالاسم، المادة أو القسم…"
          quickFilters={subjectQuickFilters}
          activeQuickFilter={selectedSubject}
          onQuickFilterChange={(id) =>
            setSelectedSubject(selectedSubject === id && id !== '' ? '' : id)
          }
          groupByToggle={{
            label: 'تجميع حسب المادة',
            active: groupBySubject,
            onToggle: () => setGroupBySubject((prev) => !prev),
          }}
          viewMode={view}
          onViewModeChange={handleViewChange}
          availableViews={['list', 'kanban']}
        />

        {view === 'kanban' ? (
          <ListPage.Kanban
            items={paginatedProfessors}
            groups={groupedBySubject}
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
                    {prof.isActive ? 'نشط' : 'معطل'}
                  </StatusBadge>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-500">
                    {prof.classCodes.length} أقسام مسندة
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProf(prof);
                      setFormModalOpen(true);
                    }}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    تعديل
                  </button>
                </div>
              </div>
            )}
          />
        ) : (
          <ListPage.Table
            columns={columns}
            items={paginatedProfessors}
            groups={groupedBySubject}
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

        {!groupBySubject && (
          <ListPage.Pagination
            page={page}
            limit={PROF_PAGE_SIZE}
            total={filteredProfessors.length}
            onPageChange={setPage}
          />
        )}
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
                  قم برفع ملف Excel (.xlsx أو .xls) الخاص بقائمة الأساتذة والإسناد التربوي المستخرج من الرقمنة.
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

      <OdooConfirmDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
        variant="warning"
        title="تعطيل الأستاذ"
        description={`هل أنت متأكد من رغبتك في تعطيل الأستاذ "${deactivateTarget?.fullName ?? ''}"؟`}
        confirmLabel="تأكيد التعطيل"
        onConfirm={async () => {
          if (deactivateTarget) {
            await setProfessorActive(deactivateTarget, false);
          }
        }}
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
