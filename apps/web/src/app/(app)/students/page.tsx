'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { type ClassRow, type ImportReport, type StudentRow, formatClassCodeAr } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { RecordPager } from '@/components/odoo/RecordPager';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooAvatar, OdooConfirmDialog } from '@/components/odoo/widgets';
import { OdooBinaryFile, OdooEmptyState } from '@/components/odoo/inputs';
import { StudentKanbanCard } from '@/components/students/StudentKanbanCard';
import { StudentFormDialog } from '@/components/students/StudentFormDialog';
import { StudentKpiStrip } from '@/components/students/StudentKpiStrip';
import { StudentBulkBar } from '@/components/students/StudentBulkBar';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

type StudentListItem = Omit<StudentRow, 'id'> & { id: string };

function StudentsContent() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // URL-driven filters
  const [q, setQ] = useUrlParam('q');
  const [selectedClassId, setSelectedClassId] = useUrlParam('classId');
  const [statusFilter, setStatusFilter] = useUrlParam('status', 'ACTIVE');
  const [pageParam, setPageParam] = useUrlParam('page', '1');
  const [viewParam, setViewParam] = useUrlParam('view', 'list');
  const [view, setView] = useState<OdooViewType>(viewParam === 'kanban' ? 'kanban' : 'list');
  const page = parseInt(pageParam, 10) || 1;
  const limit = 25;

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
  }, [q, selectedClassId, statusFilter, page]);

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

  // Active-student count for the KPI strip (refreshed when the list changes).
  const [activeCount, setActiveCount] = useState<number | null>(null);
  useEffect(() => {
    apiFetch<{ total: number }>('/students?status=ACTIVE&limit=1')
      .then((r) => setActiveCount(r.total))
      .catch(() => setActiveCount(null));
  }, [total]);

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
        <div className="flex items-center gap-2">
          <OdooAvatar name={std.fullName} size="sm" />
          <Link href={`/students/${std.id}`} className="font-medium hover:text-primary transition-colors">
            {std.fullName}
          </Link>
        </div>
      ),
    },
    {
      key: 'birthDate',
      label: 'تاريخ الميلاد',
      render: (_val, std) => <span className="text-muted-foreground text-xs">{std.birthDate}</span>,
    },
    {
      key: 'sex',
      label: 'الجنس',
      render: (_val, std) => (
        <span
          className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
            std.sex === 'M' ? 'bg-blue-50 text-blue-700' : 'bg-pink-50 text-pink-700'
          }`}
        >
          {std.sex === 'M' ? 'ذكر' : 'أنثى'}
        </span>
      ),
    },
    {
      key: 'classCode',
      label: 'القسم',
      sortable: true,
      render: (_val, std) => <span className="font-semibold text-xs">{std.classCode ? formatClassCodeAr(std.classCode) : '—'}</span>,
    },
    {
      key: 'repeating',
      label: 'الصفة',
      render: (_val, std) =>
        std.repeating ? (
          <span className="inline-block px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-700 font-medium">
            معيد
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">جديد</span>
        ),
    },
    {
      key: 'status',
      label: 'الحالة',
      render: (_val, std) => (
        <StatusBadge
          status={
            std.status === 'ACTIVE' ? 'success' : std.status === 'TRANSFERRED' ? 'info' : 'danger'
          }
        >
          {std.status === 'ACTIVE' ? 'نشط' : std.status === 'TRANSFERRED' ? 'محول' : 'مشطوب'}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      label: 'تفاصيل',
      render: (_val, std) => (
        <Link
          href={`/students/${std.id}`}
          className="text-xs text-primary hover:underline font-medium"
        >
          عرض الملف ←
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Accessible heading for screen readers & existing page title tests */}
      <h1 className="sr-only">قائمة التلاميذ</h1>

      {/* Modern Odoo ControlPanel */}
      <ControlPanel
        breadcrumbs={[
          { label: 'التلاميذ', href: '/students' },
          { label: 'قائمة التلاميذ' },
        ]}
        searchQuery={q}
        onSearchChange={(val) => {
          setQ(val);
          setPageParam('1');
        }}
        searchPlaceholder="بحث بالاسم أو رقم التعريف…"
        currentView={view}
        onViewChange={(v) => {
          setView(v);
          setViewParam(v);
        }}
        availableViews={['list', 'kanban']}
        primaryAction={{
          label: 'إضافة تلميذ',
          onClick: () => setCreateDialogOpen(true),
        }}
        secondaryActions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setImportModalOpen(true);
              setImportSuccessMsg(null);
              setImportError(null);
              setCheckReport(null);
              setSelectedFile(null);
            }}
          >
            استيراد التلاميذ
          </Button>
        }
        pager={
          total > limit ? (
            <RecordPager
              page={page}
              limit={limit}
              total={total}
              onPageChange={(p) => setPageParam(String(p))}
            />
          ) : null
        }
        filterOptions={[
          { id: 'ACTIVE', label: 'نشط فقط', active: statusFilter === 'ACTIVE' },
          { id: 'TRANSFERRED', label: 'محول', active: statusFilter === 'TRANSFERRED' },
          { id: 'REMOVED', label: 'مشطوب', active: statusFilter === 'REMOVED' },
        ]}
        onFilterToggle={(id) => {
          setStatusFilter(statusFilter === id ? 'ALL' : id);
          setPageParam('1');
        }}
        groupByOptions={classesList.map((c) => ({
          id: String(c.id),
          label: `قسم ${formatClassCodeAr(c.code)}`,
          active: selectedClassId === String(c.id),
        }))}
        onGroupByToggle={(id) => {
          setSelectedClassId(selectedClassId === id ? '' : id);
          setPageParam('1');
        }}
        activeFilters={[
          ...(statusFilter && statusFilter !== 'ALL'
            ? [
                {
                  id: 'status',
                  label:
                    statusFilter === 'ACTIVE'
                      ? 'نشط'
                      : statusFilter === 'TRANSFERRED'
                        ? 'محول'
                        : 'مشطوب',
                },
              ]
            : []),
          ...(selectedClassId
            ? [
                {
                  id: 'class',
                  label: (() => { const c = classesList.find((c) => String(c.id) === selectedClassId); return c ? formatClassCodeAr(c.code) : 'قسم'; })(),
                },
              ]
            : []),
        ]}
        onFilterRemove={(id) => {
          if (id === 'status') setStatusFilter('ALL');
          if (id === 'class') setSelectedClassId('');
          setPageParam('1');
        }}
      />

      {/* KPI summary strip */}
      <StudentKpiStrip
        classes={classesList}
        activeCount={activeCount}
        active={
          statusFilter === 'ACTIVE'
            ? 'active'
            : (statusFilter === 'ALL' || !statusFilter) && !selectedClassId && !q.trim()
              ? 'all'
              : null
        }
        onSelect={(kpi) => {
          if (kpi === 'all') {
            setStatusFilter('ALL');
            setSelectedClassId('');
            setQ('');
          } else if (kpi === 'active') {
            setStatusFilter('ACTIVE');
          }
          setPageParam('1');
        }}
      />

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

      {/* Dual View Rendering: List or Kanban */}
      <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
        {loading ? (
          <div className="space-y-2 rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : students.length === 0 ? (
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
        ) : view === 'kanban' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
            emptyMessage="لا يوجد تلاميذ مطابقين لمعايير البحث."
          />
        )}
      </div>

      {total > limit && (
        <Pagination
          page={page}
          pageCount={Math.ceil(total / limit)}
          onPageChange={(p) => setPageParam(String(p))}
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
