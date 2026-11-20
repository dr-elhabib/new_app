'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, Filter, Layers, Plus, Search, Upload, X } from 'lucide-react';
import { type ClassRow, type ImportReport, type StudentRow, formatClassCodeAr } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { type OdooViewType, ViewSwitcher } from '@/components/odoo/ViewSwitcher';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooAvatar, OdooConfirmDialog } from '@/components/odoo/widgets';
import { OdooBinaryFile, OdooEmptyState } from '@/components/odoo/inputs';
import { StudentKanbanCard } from '@/components/students/StudentKanbanCard';
import { StudentFormDialog } from '@/components/students/StudentFormDialog';
import { StudentBulkBar } from '@/components/students/StudentBulkBar';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

type StudentListItem = Omit<StudentRow, 'id'> & { id: string };

function StudentsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname() ?? '/data/students';

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [total, setTotal] = useState(0);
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
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [confirmCommitOpen, setConfirmCommitOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState<string>('fullName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Load classes
  useEffect(() => {
    apiFetch<ClassRow[]>('/classes')
      .then(setClassesList)
      .catch(() => {});
  }, []);

  // Load students
  const loadStudents = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (selectedClassId) params.set('classId', selectedClassId);
    if (statusFilter && statusFilter !== 'ALL') params.set('status', statusFilter);
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);
    params.set('page', String(page));
    params.set('limit', String(limit));

    apiFetch<{ items: StudentRow[]; total: number }>(`/students?${params.toString()}`)
      .then((res) => {
        setStudents(res.items);
        setTotal(res.total);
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
      const formData = new FormData();
      formData.append('file', selectedFile);

      const uploaded = await apiFetch<{ id: number }>('/files?kind=SPREADSHEET', {
        method: 'POST',
        body: formData,
      });

      const report = await apiFetch<ImportReport>('/imports/STUDENTS/check', {
        method: 'POST',
        body: JSON.stringify({ fileId: uploaded.id }),
      });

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
      const res = await apiFetch<{ committed: number }>('/imports/STUDENTS/commit', {
        method: 'POST',
        body: JSON.stringify({ fileId: checkReport.fileId }),
      });

      setImportSuccessMsg(`تم استيراد ${res.committed} تلميذ بنجاح.`);
      setCheckReport(null);
      setSelectedFile(null);
      loadStudents();
      apiFetch<ClassRow[]>('/classes')
        .then(setClassesList)
        .catch(() => {});
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل حفظ الاستيراد.');
    } finally {
      setCommitting(false);
    }
  };

  const columns: OdooListColumn<StudentListItem>[] = [
    {
      key: 'fullName',
      label: 'اللقب والاسم',
      sortable: true,
      render: (_val, std) => (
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
      render: (_val, std) => {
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
      render: (_val, std) => (
        <span className="inline-block px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">
          {std.sex === 'M' ? 'ذكر' : 'أنثى'}
        </span>
      ),
    },
    {
      key: 'classCode',
      label: 'القسم',
      sortable: true,
      render: (_val, std) => (
        <span className="font-semibold text-xs text-slate-800">
          {std.classCode ? formatClassCodeAr(std.classCode) : '—'}
        </span>
      ),
    },
    {
      key: 'repeating',
      label: 'الصفة',
      render: (_val, std) =>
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
      render: (_val, std) => (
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
      render: (_val, std) => (
        <Link
          href={`/students/${std.id}`}
          className="text-xs font-semibold text-slate-700 hover:text-primary transition-colors inline-flex items-center gap-1"
        >
          <span>عرض الملف</span>
          <span aria-hidden="true">←</span>
        </Link>
      ),
    },
  ];

  return (
    <div
      className={
        selectedIds.length > 0
          ? 'space-y-4 pb-20 sm:pb-24 transition-[padding] duration-200'
          : 'space-y-4 transition-[padding] duration-200'
      }
    >
      {/* Canvas Page Header matching prototype */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <nav
            aria-label="مسار التنقل"
            className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1"
          >
            <span className="font-medium text-slate-500">تسجيل بيانات</span>
            <ChevronLeft aria-hidden="true" className="size-3 text-slate-400" />
            <span className="font-semibold text-slate-700">التلاميذ</span>
          </nav>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">قائمة التلاميذ</h1>
          <p className="text-xs text-slate-500 mt-1">
            ابحث عن التلاميذ، صفّ القائمة، أو نفّذ إجراءات جماعية.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => {
              setImportModalOpen(true);
              setImportSuccessMsg(null);
              setImportError(null);
              setCheckReport(null);
              setSelectedFile(null);
            }}
            className="h-9 px-3.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-2xs transition-colors"
          >
            <span>استيراد التلاميذ</span>
            <Upload className="size-4 text-slate-500" aria-hidden="true" />
          </Button>
          <Button
            onClick={() => setCreateDialogOpen(true)}
            className="h-9 px-3.5 bg-primary hover:bg-primary-hover text-primary-foreground rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>إضافة تلميذ</span>
          </Button>
        </div>
      </div>

      {importSuccessMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center justify-between">
          <span>{importSuccessMsg}</span>
          <button
            onClick={() => setImportSuccessMsg(null)}
            className="text-emerald-600 hover:text-emerald-800 font-bold px-1"
          >
            ×
          </button>
        </div>
      )}

      {/* Contextual bulk-actions bar */}
      <StudentBulkBar
        count={selectedIds.length}
        onExport={handleExportSelected}
        onClear={() => setSelectedIds([])}
      />

      {/* Unified Table Card */}
      <div className="rounded-xl border border-border bg-card shadow-soft overflow-hidden">
        {/* Table Toolbar matching prototype */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border-b border-border">
          {/* Right (start in RTL): Search Input + Active Filter Chips */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1 max-w-xl">
            <div className="relative w-64 sm:w-72">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              />
              <Input
                type="search"
                autoComplete="off"
                spellCheck={false}
                value={q}
                onChange={(e) => {
                  updateFilters({ q: e.target.value, page: '1' });
                }}
                placeholder="بحث بالاسم أو رقم التعريف…"
                aria-label="بحث بالاسم أو رقم التعريف"
                className="h-9 ps-9 pe-3 text-xs bg-slate-50 border-slate-200 rounded-lg placeholder:text-slate-400 focus:bg-white focus:border-brand focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/15 focus-visible:ring-offset-0 focus-visible:outline-none transition-colors"
              />
            </div>

            {/* Inline active filter chips */}
            {statusFilter && statusFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/70 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                <span>
                  {statusFilter === 'ACTIVE'
                    ? 'نشط'
                    : statusFilter === 'TRANSFERRED'
                      ? 'محول'
                      : 'مشطوب'}
                </span>
                <button
                  type="button"
                  aria-label="إزالة التصفية"
                  onClick={() => {
                    updateFilters({ status: 'ALL', page: '1' });
                  }}
                  className="rounded p-0.5 hover:bg-blue-100 transition-colors"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}

            {selectedClassId && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                <span>
                  {(() => {
                    const c = classesList.find((c) => String(c.id) === selectedClassId);
                    return c ? formatClassCodeAr(c.code) : 'قسم';
                  })()}
                </span>
                <button
                  type="button"
                  aria-label="إزالة تصفية القسم"
                  onClick={() => {
                    updateFilters({ classId: '', page: '1' });
                  }}
                  className="rounded p-0.5 hover:bg-slate-200 transition-colors"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}
          </div>

          {/* Left (end in RTL): Filters, Group By, ViewSwitcher */}
          <div className="flex items-center gap-2">
            {/* Filter Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 text-xs font-medium bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <Filter aria-hidden="true" className="size-3.5 text-slate-500" />
                  <span>فلاتر</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>تصفية النتائج</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem
                  checked={statusFilter === 'ACTIVE'}
                  onCheckedChange={() => {
                    updateFilters({
                      status: statusFilter === 'ACTIVE' ? 'ALL' : 'ACTIVE',
                      page: '1',
                    });
                  }}
                >
                  نشط فقط
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={statusFilter === 'TRANSFERRED'}
                  onCheckedChange={() => {
                    updateFilters({
                      status: statusFilter === 'TRANSFERRED' ? 'ALL' : 'TRANSFERRED',
                      page: '1',
                    });
                  }}
                >
                  محول
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={statusFilter === 'REMOVED'}
                  onCheckedChange={() => {
                    updateFilters({
                      status: statusFilter === 'REMOVED' ? 'ALL' : 'REMOVED',
                      page: '1',
                    });
                  }}
                >
                  مشطوب
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Group By Dropdown */}
            {classesList.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5 text-xs font-medium bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    <Layers aria-hidden="true" className="size-3.5 text-slate-500" />
                    <span>تجميع حسب</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 max-h-60 overflow-y-auto">
                  <DropdownMenuLabel>تجميع حسب القسم</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {classesList.map((c) => (
                    <DropdownMenuCheckboxItem
                      key={c.id}
                      checked={selectedClassId === String(c.id)}
                      onCheckedChange={() => {
                        updateFilters({
                          classId: selectedClassId === String(c.id) ? '' : String(c.id),
                          page: '1',
                        });
                      }}
                    >
                      قسم {formatClassCodeAr(c.code)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* View Switcher */}
            <ViewSwitcher
              currentView={view}
              onViewChange={(v) => {
                setView(v);
                updateFilters({ view: v });
              }}
              availableViews={['list', 'kanban']}
            />
          </div>
        </div>

        {/* Dual View Rendering: List or Kanban */}
        <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
          {loading ? (
            <div className="space-y-2 p-6">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : students.length === 0 ? (
            <div className="p-6">
              <OdooEmptyState
                title="لا يوجد تلاميذ مطابقين لمعايير البحث."
                description="يمكنك تعديل معايير البحث أو استيراد تلاميذ جدد."
                actionLabel="استيراد التلاميذ"
                onAction={() => {
                  setImportModalOpen(true);
                  setImportSuccessMsg(null);
                  setImportError(null);
                  setCheckReport(null);
                  setSelectedFile(null);
                }}
              />
            </div>
          ) : view === 'kanban' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4">
              {students.map((std) => (
                <StudentKanbanCard key={std.id} student={std} />
              ))}
            </div>
          ) : (
            <OdooListView<StudentListItem>
              columns={columns}
              data={students.map((std) => ({ ...std, id: String(std.id) }))}
              selectedIds={selectedIds}
              onSelectChange={setSelectedIds}
              onSort={(key, direction) => {
                setSortBy(key);
                setSortOrder(direction);
                updateFilters({ page: '1' });
              }}
              emptyMessage="لا يوجد تلاميذ مطابقين لمعايير البحث."
              className="border-0 rounded-none shadow-none"
            />
          )}
        </div>
      </div>

      {total > limit && (
        <Pagination
          page={page}
          pageCount={Math.ceil(total / limit)}
          onPageChange={(p) => updateFilters({ page: String(p) })}
          totalItems={total}
        />
      )}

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
    </div>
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
