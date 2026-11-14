'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Upload } from 'lucide-react';
import type { ClassRow, ImportReport, StudentRow } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { StudentKanbanCard } from '@/components/students/StudentKanbanCard';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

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

  const columns: DataTableColumn<StudentRow>[] = [
    {
      key: 'matricule',
      header: 'رقم التعريف',
      render: (std) => (
        <span className="font-mono text-xs text-muted-foreground">{std.matricule || '—'}</span>
      ),
    },
    {
      key: 'fullName',
      header: 'اللقب والاسم',
      render: (std) => (
        <Link href={`/students/${std.id}`} className="font-medium hover:text-primary transition">
          {std.fullName}
        </Link>
      ),
    },
    {
      key: 'birthDate',
      header: 'تاريخ الميلاد',
      render: (std) => <span className="text-muted-foreground">{std.birthDate}</span>,
    },
    {
      key: 'sex',
      header: 'الجنس',
      render: (std) => (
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
      header: 'القسم',
      render: (std) => <span className="font-semibold">{std.classCode || '—'}</span>,
    },
    {
      key: 'repeating',
      header: 'الصفة',
      render: (std) =>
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
      header: 'الحالة',
      render: (std) => (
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
      header: 'تفاصيل',
      render: (std) => (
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
          label: 'استيراد التلاميذ',
          onClick: () => {
            setImportModalOpen(true);
            setImportSuccessMsg(null);
            setImportError(null);
            setCheckReport(null);
            setSelectedFile(null);
          },
        }}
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
          label: `قسم ${c.code}`,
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
                  label: classesList.find((c) => String(c.id) === selectedClassId)?.code || 'قسم',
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
          <EmptyState
            title="لا يوجد تلاميذ مطابقين لمعايير البحث."
            description="يمكنك تعديل معايير البحث أو استيراد تلاميذ جدد."
            action={{ label: 'استيراد التلاميذ', href: '/students' }}
          />
        ) : view === 'kanban' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {students.map((std) => (
              <StudentKanbanCard key={std.id} student={std} />
            ))}
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={students}
            rowKey={(std) => std.id}
            caption="قائمة التلاميذ"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-background rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-border max-h-[90vh] overflow-y-auto space-y-5 text-start">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-foreground">استيراد قائمة التلاميذ</h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-xl font-bold"
              >
                ×
              </button>
            </div>

            <p className="text-sm text-muted-foreground">
              قم برفع ملف Excel (.xlsx) المستخرج من الأرضية الرقمية لوزارة التربية الوطنية.
            </p>

            {importError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-sm">
                {importError}
              </div>
            )}

            {!checkReport ? (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary transition">
                  <input
                    type="file"
                    accept=".xlsx"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-secondary file:text-secondary-foreground hover:file:bg-secondary/80 cursor-pointer"
                  />
                  {selectedFile && (
                    <p className="text-xs text-muted-foreground mt-2">
                      الملف المختار: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)}{' '}
                      KB)
                    </p>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button type="button" variant="outline" onClick={() => setImportModalOpen(false)}>
                    إلغاء
                  </Button>
                  <Button
                    type="button"
                    disabled={!selectedFile || uploading}
                    onClick={handleCheckFile}
                  >
                    {uploading ? 'جاري الفحص…' : 'فحص الملف'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="bg-muted/50 p-3 rounded-lg border border-border text-center">
                    <div className="text-xs text-muted-foreground">إجمالي الصفوف</div>
                    <div className="text-lg font-bold text-foreground tabular-nums">
                      {checkReport.totalRows}
                    </div>
                  </div>
                  <div className="bg-emerald-500/10 p-3 rounded-lg border border-emerald-500/20 text-center">
                    <div className="text-xs text-emerald-700">الصفوف الصالحة</div>
                    <div className="text-lg font-bold text-emerald-800 tabular-nums">
                      {checkReport.validRows}
                    </div>
                  </div>
                  <div className="bg-amber-500/10 p-3 rounded-lg border border-amber-500/20 text-center">
                    <div className="text-xs text-amber-700">التنبيهات والملاحظات</div>
                    <div className="text-lg font-bold text-amber-800 tabular-nums">
                      {checkReport.issues.length}
                    </div>
                  </div>
                </div>

                {checkReport.issues.filter((i) => i.code === 'CLASS_MISSING').length > 0 && (
                  <div className="p-3 bg-secondary border border-border text-secondary-foreground rounded-lg text-xs space-y-1">
                    <div className="font-bold flex items-center gap-1">
                      <span>ℹ️</span> أقسام جديدة سيتم إنشاؤها تلقائيًا:
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {checkReport.issues
                        .filter((i) => i.code === 'CLASS_MISSING')
                        .map((i, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 bg-background border border-border rounded text-foreground font-semibold"
                          >
                            {i.value}
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                {checkReport.issues.filter((i) => i.code !== 'CLASS_MISSING').length > 0 && (
                  <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-xs space-y-1">
                    <div className="font-bold">أخطاء في البيانات تمنع الاستيراد:</div>
                    <ul className="list-disc list-inside space-y-0.5 max-h-32 overflow-y-auto">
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

                <div className="flex justify-between items-center pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckReport(null);
                      setSelectedFile(null);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    ← اختيار ملف آخر
                  </button>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setImportModalOpen(false)}
                    >
                      إلغاء
                    </Button>
                    <Button
                      type="button"
                      disabled={!checkReport.canCommit || committing}
                      onClick={handleCommit}
                    >
                      {committing ? 'جاري الحفظ…' : 'تأكيد واستيراد'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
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
