'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Eye, Plus, Upload, Users, UserCheck, UserMinus, RotateCcw } from 'lucide-react';
import {
  type ClassRow,
  FileKind,
  type ImportReport,
  type SpecialtyNotice,
  type StudentRow,
  formatClassCodeAr,
} from '@oriachad/shared';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooAvatar, OdooConfirmDialog } from '@/components/odoo/widgets';
import { OdooBinaryFile } from '@/components/odoo/inputs';
import { StudentKanbanCard } from '@/components/students/StudentKanbanCard';
import { StudentFormDialog } from '@/components/students/StudentFormDialog';
import { StudentBulkBar } from '@/components/students/StudentBulkBar';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { classesService } from '@/services/classes.service';
import { filesService } from '@/services/files.service';
import { importsService } from '@/services/imports.service';
import { studentsService, type StudentsStats } from '@/services/students.service';

const STUDENT_STATUS_FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'ACTIVE', label: 'نشط' },
  { id: 'TRANSFERRED', label: 'محول' },
  { id: 'REMOVED', label: 'مشطوب' },
] as const;

const STUDENT_SORT_OPTIONS = [
  { value: 'fullName:asc', label: 'الاسم (أ-ي)' },
  { value: 'fullName:desc', label: 'الاسم (ي-أ)' },
  { value: 'classCode:asc', label: 'القسم (تصاعدي)' },
] as const;

function StudentsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname() ?? '/data/students';

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<StudentsStats | null>(null);
  const [loading, setLoading] = useState(true);

  // URL-driven filters
  const q = searchParams?.get('q') ?? '';
  const selectedClassId = searchParams?.get('classId') ?? '';
  const statusFilter = searchParams?.get('status') ?? 'ACTIVE';
  const pageParam = searchParams?.get('page') ?? '1';
  const viewParam = searchParams?.get('view') ?? 'list';
  const [view, setView] = useState<OdooViewType>(viewParam === 'kanban' ? 'kanban' : 'list');
  const page = parseInt(pageParam, 10) || 1;
  const limit = 25;

  const updateFilters = useCallback(
    (updates: { q?: string; classId?: string; status?: string; page?: string; view?: string }) => {
      const sp = new URLSearchParams(searchParams?.toString() ?? '');
      if ('q' in updates) {
        if (updates.q && updates.q.trim()) sp.set('q', updates.q.trim());
        else sp.delete('q');
      }
      if ('classId' in updates) {
        if (updates.classId) sp.set('classId', updates.classId);
        else sp.delete('classId');
      }
      if ('status' in updates) {
        if (updates.status && updates.status !== 'ACTIVE') sp.set('status', updates.status);
        else sp.delete('status');
      }
      if ('page' in updates) {
        if (updates.page && updates.page !== '1') sp.set('page', updates.page);
        else sp.delete('page');
      }
      if ('view' in updates) {
        if (updates.view && updates.view !== 'list') sp.set('view', updates.view);
        else sp.delete('view');
      }
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  // Classes list for filter
  const [classesList, setClassesList] = useState<ClassRow[]>([]);

  // Import modal state
  const [importModalOpen, setImportModalOpen] = useState(
    () => searchParams.get('import') === '1',
  );
  const [confirmCommitOpen, setConfirmCommitOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [importNotices, setImportNotices] = useState<SpecialtyNotice[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState<string>('fullName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Load classes
  useEffect(() => {
    classesService.list()
      .then(setClassesList)
      .catch(() => {});
  }, []);

  // Load students
  const loadStudents = useCallback(() => {
    setLoading(true);
    studentsService
      .list({ q, classId: selectedClassId, status: statusFilter, sortBy, sortOrder, page, limit })
      .then((res) => {
        setStudents(res.items);
        setTotal(res.total);
        if (res.stats) setStats(res.stats);
      })
      .catch(() => {
        setStudents([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [q, selectedClassId, statusFilter, page, sortBy, sortOrder]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Row selection for the bulk-actions bar (cleared when the result set changes).
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  useEffect(() => {
    setSelectedIds([]);
  }, [page, q, selectedClassId, statusFilter]);

  const handleExportSelected = () => {
    const statusAr: Record<string, string> = {
      ACTIVE: 'نشط',
      TRANSFERRED: 'محول',
      REMOVED: 'مشطوب',
    };
    const rows = students.filter((s) => selectedIds.includes(String(s.id)));
    const header = ['اللقب والاسم', 'تاريخ الميلاد', 'القسم', 'الحالة'];
    const lines = [
      header,
      ...rows.map((s) => [s.fullName, s.birthDate, s.classCode ?? '', statusAr[s.status] ?? s.status]),
    ];
    const csv = lines
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'students-selected.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };


  // Handle file select and check
  const handleCheckFile = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setImportError(null);
    setCheckReport(null);

    try {
      const uploaded = await filesService.upload(selectedFile, FileKind.SPREADSHEET);
      const report = await importsService.check('STUDENTS', { fileId: uploaded.id });

      setCheckReport(report);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل فحص الملف. تأكد من صحة التنسيق.');
    } finally {
      setUploading(false);
    }
  };

  // Commit import
  const handleCommit = async () => {
    if (!checkReport) return;
    setCommitting(true);
    setImportError(null);

    try {
      const res = await importsService.commit('STUDENTS', { fileId: checkReport.fileId });

      setImportSuccessMsg(`تم استيراد ${res.committed} تلميذ بنجاح.`);
      setImportNotices(res.notices);
      setCheckReport(null);
      setSelectedFile(null);
      loadStudents();
      classesService.list()
        .then(setClassesList)
        .catch(() => {});
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل حفظ الاستيراد.');
    } finally {
      setCommitting(false);
    }
  };

  const columns: ListPageColumn<StudentRow>[] = [
    {
      key: 'fullName',
      label: 'اللقب والاسم',
      sortable: true,
      render: (std) => (
        <div className="flex items-center gap-2.5">
          <OdooAvatar name={std.fullName} size="sm" />
          <Link
            href={`/data/students/${std.id}`}
            className="font-bold text-slate-900 hover:text-primary transition-colors text-sm"
          >
            {std.fullName}
          </Link>
        </div>
      ),
    },
    {
      key: 'birthDate',
      label: 'تاريخ الميلاد',
      render: (std) => {
        if (!std.birthDate) return <span className="text-slate-400 text-xs">—</span>;
        const parts = std.birthDate.split('-');
        const formatted =
          parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : std.birthDate;
        return <span className="text-slate-700 text-xs tabular-nums">{formatted}</span>;
      },
    },
    {
      key: 'sex',
      label: 'الجنس',
      render: (std) => (
        <span className="inline-block px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">
          {std.sex === 'M' ? 'ذكر' : 'أنثى'}
        </span>
      ),
    },
    {
      key: 'classCode',
      label: 'القسم',
      sortable: true,
      render: (std) => (
        <span className="font-semibold text-xs text-slate-800">
          {std.classCode ? formatClassCodeAr(std.classCode) : '—'}
        </span>
      ),
    },
    {
      key: 'repeating',
      label: 'الصفة',
      render: (std) =>
        std.repeating ? (
          <span className="inline-block px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-700 font-semibold">
            معيد
          </span>
        ) : (
          <span className="text-slate-500 text-xs">جديد</span>
        ),
    },
    {
      key: 'status',
      label: 'الحالة',
      render: (std) => (
        <span
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border',
            std.status === 'ACTIVE'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
              : std.status === 'TRANSFERRED'
                ? 'bg-blue-50 text-blue-700 border-blue-200/70'
                : 'bg-rose-50 text-rose-700 border-rose-200/70',
          )}
        >
          <span
            className={cn(
              'size-1.5 rounded-full',
              std.status === 'ACTIVE'
                ? 'bg-emerald-500'
                : std.status === 'TRANSFERRED'
                  ? 'bg-blue-500'
                  : 'bg-rose-500',
            )}
            aria-hidden="true"
          />
          {std.status === 'ACTIVE' ? 'نشط' : std.status === 'TRANSFERRED' ? 'محول' : 'مشطوب'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (std) => (
        <ListPage.RowActions
          primary={{
            label: 'عرض',
            href: `/data/students/${std.id}`,
            icon: <Eye className="size-3 text-slate-400" />,
          }}
        />
      ),
    },
  ];

  const totalStudentsCount = stats?.total ?? total;
  const activeCount = stats?.active ?? students.filter((s) => s.status === 'ACTIVE').length;
  const repeatersCount = stats?.repeating ?? students.filter((s) => s.repeating).length;
  const nonActiveCount = stats?.nonActive ?? students.filter((s) => s.status !== 'ACTIVE').length;

  return (
    <ListPage
      className={
        selectedIds.length > 0
          ? 'pb-20 sm:pb-24 transition-[padding] duration-200'
          : 'transition-[padding] duration-200'
      }
    >
      <ListPage.Header
        breadcrumbs={[{ label: 'تسجيل بيانات' }, { label: 'التلاميذ' }]}
        title="قائمة التلاميذ"
        subtitle="ابحث عن التلاميذ، صفّ القائمة، أو نفّذ إجراءات جماعية."
        actions={
          <>
            <Link
              href={studioUrl('stats-students-mains', '/statistics/students/mains', 'إحصائيات التلاميذ حسب الأقسام', '/data/students')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              طباعة
            </Link>
            <button
              type="button"
              onClick={() => {
                setImportModalOpen(true);
                setImportSuccessMsg(null);
                setImportError(null);
                setCheckReport(null);
                setSelectedFile(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              <Upload className="size-3.5 text-slate-500" aria-hidden="true" />
              استيراد التلاميذ
            </button>
            <button
              type="button"
              onClick={() => setCreateDialogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              إضافة تلميذ
            </button>
          </>
        }
      />

      <ListPage.Alert
        message={importSuccessMsg ? { type: 'ok', text: importSuccessMsg } : null}
        onDismiss={() => setImportSuccessMsg(null)}
      />

      {importNotices.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5"
        >
          <ul className="space-y-1">
            {importNotices.map((notice) => (
              <li key={notice.classId}>{notice.messageAr}</li>
            ))}
          </ul>
          <Link href="/data/classes" className="font-semibold underline underline-offset-2">
            إضافة التخصصات من صفحة الأقسام
          </Link>
        </div>
      )}

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي التلاميذ"
          value={totalStudentsCount}
          loading={loading}
          tone="slate"
          active={statusFilter === 'ALL'}
          onClick={() => updateFilters({ status: 'ALL', page: '1' })}
          icon={<Users className="size-4" />}
        />
        <ListPage.KpiCard
          label="التلاميذ النشطون"
          value={activeCount}
          loading={loading}
          tone="emerald"
          active={statusFilter === 'ACTIVE'}
          onClick={() => updateFilters({ status: 'ACTIVE', page: '1' })}
          icon={<UserCheck className="size-4" />}
        />
        <ListPage.KpiCard
          label="المعيدون"
          value={repeatersCount}
          loading={loading}
          tone="amber"
          icon={<RotateCcw className="size-4" />}
        />
        <ListPage.KpiCard
          label="محول / مشطوب"
          value={nonActiveCount}
          loading={loading}
          tone="rose"
          icon={<UserMinus className="size-4" />}
        />
      </ListPage.KpiRow>

      <StudentBulkBar
        count={selectedIds.length}
        onExport={handleExportSelected}
        onClear={() => setSelectedIds([])}
      />

      <ListPage.Card>
        <ListPage.Toolbar
          search={q}
          onSearchChange={(val) => updateFilters({ q: val, page: '1' })}
          searchPlaceholder="بحث بالاسم أو رقم التعريف…"
          quickFilters={STUDENT_STATUS_FILTERS}
          activeQuickFilter={statusFilter}
          onQuickFilterChange={(id) => updateFilters({ status: id, page: '1' })}
          filtersSlot={
            classesList.length > 0 ? (
              <select
                value={selectedClassId}
                onChange={(e) => updateFilters({ classId: e.target.value, page: '1' })}
                aria-label="تصفية حسب القسم"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs focus:outline-none focus:ring-1 focus:ring-slate-400"
              >
                <option value="">كل الأقسام</option>
                {classesList.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {formatClassCodeAr(c.code)}
                  </option>
                ))}
              </select>
            ) : null
          }
          sortOptions={STUDENT_SORT_OPTIONS}
          sortValue={`${sortBy}:${sortOrder}`}
          onSortChange={(val) => {
            const [field, dir] = val.split(':') as [string, 'asc' | 'desc'];
            setSortBy(field);
            setSortOrder(dir);
            updateFilters({ page: '1' });
          }}
          viewMode={view}
          onViewModeChange={(v) => {
            setView(v);
            updateFilters({ view: v });
          }}
          availableViews={['list', 'kanban']}
        />

        {view === 'kanban' ? (
          <ListPage.Kanban
            items={students}
            getItemKey={(std) => std.id}
            loading={loading}
            loadingMessage="جاري تحميل قائمة التلاميذ…"
            emptyMessage="لا يوجد تلاميذ مطابقين لمعايير البحث."
            gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
            renderCard={(std) => <StudentKanbanCard student={std} />}
          />
        ) : (
          <ListPage.Table
            columns={columns}
            items={students}
            getRowKey={(std) => std.id}
            loading={loading}
            loadingMessage="جاري تحميل قائمة التلاميذ…"
            emptyMessage="لا يوجد تلاميذ مطابقين لمعايير البحث."
            selectedIds={selectedIds}
            onSelectChange={(ids) => setSelectedIds(ids.map(String))}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key, direction) => {
              setSortBy(key);
              setSortOrder(direction);
              updateFilters({ page: '1' });
            }}
          />
        )}

        <ListPage.Pagination
          page={page}
          limit={limit}
          total={total}
          onPageChange={(p) => updateFilters({ page: String(p) })}
        />
      </ListPage.Card>

      {/* Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-bold text-foreground">استيراد قائمة التلاميذ</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  رفع ملف Excel (.xlsx أو .xls) المستخرج من الأرضية الرقمية لوزارة التربية الوطنية.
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
                <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-xl text-xs font-medium">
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
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="bg-muted/50 p-3 rounded-xl border border-border text-center">
                      <div className="text-xs text-muted-foreground">إجمالي الصفوف</div>
                      <div className="text-lg font-bold text-foreground tabular-nums">
                        {checkReport.totalRows}
                      </div>
                    </div>
                    <div className="bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/20 text-center">
                      <div className="text-xs text-emerald-700">الصفوف الصالحة</div>
                      <div className="text-lg font-bold text-emerald-800 tabular-nums">
                        {checkReport.validRows}
                      </div>
                    </div>
                    <div className="bg-amber-500/10 p-3 rounded-xl border border-amber-500/20 text-center">
                      <div className="text-xs text-amber-700">التنبيهات والملاحظات</div>
                      <div className="text-lg font-bold text-amber-800 tabular-nums">
                        {checkReport.issues.length}
                      </div>
                    </div>
                  </div>

                  {checkReport.issues.filter((i) => i.code === 'CLASS_MISSING').length > 0 && (
                    <div className="p-3.5 bg-secondary border border-border text-secondary-foreground rounded-xl text-xs space-y-1.5">
                      <div className="font-bold flex items-center gap-1">
                        <span>ℹ️</span> أقسام جديدة سيتم إنشاؤها تلقائيًا:
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {checkReport.issues
                          .filter((i) => i.code === 'CLASS_MISSING')
                          .map((i, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 bg-background border border-border rounded-md text-foreground font-semibold shadow-2xs"
                            >
                              {i.value ? formatClassCodeAr(i.value) : ''}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}

                  {checkReport.issues.filter((i) => i.code !== 'CLASS_MISSING').length > 0 && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-xl text-xs space-y-1">
                      <div className="font-bold">أخطاء في البيانات تمنع الاستيراد:</div>
                      <ul className="list-disc list-inside space-y-0.5 max-h-36 overflow-y-auto">
                        {checkReport.issues
                          .filter((i) => i.code !== 'CLASS_MISSING')
                          .map((i, idx) => (
                            <li key={idx}>
                              صف {i.row}: {i.column ? `عمود ${i.column} - ` : ''}
                              {i.code} {i.value ? `(${i.value})` : ''}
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
                  <Button type="button" variant="outline" size="sm" onClick={() => setImportModalOpen(false)}>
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
                      onClick={() => setConfirmCommitOpen(true)}
                    >
                      {committing ? 'جاري الحفظ…' : 'تأكيد واستيراد'}
                    </Button>
                  </div>
                </>
              )}
            </div>

            <OdooConfirmDialog
              open={confirmCommitOpen}
              onOpenChange={setConfirmCommitOpen}
              title="تأكيد اعتماد الاستيراد"
              description={`سيتم استيراد ${checkReport?.validRows ?? 0} تلميذ وحفظهم في قاعدة البيانات.`}
              confirmLabel="تأكيد واستيراد"
              onConfirm={handleCommit}
            />
          </div>
        </div>
      )}

      <StudentFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        mode="create"
        classes={classesList}
        onSuccess={loadStudents}
      />
    </ListPage>
  );
}

export default function StudentsPage() {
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
      <StudentsContent />
    </Suspense>
  );
}
