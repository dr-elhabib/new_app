'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import type { ClassRow } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

function ClassesContent() {
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // URL search
  const [q, setQ] = useUrlParam('q');

  // Archive modal
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [classToArchive, setClassToArchive] = useState<ClassRow | null>(null);
  const [targetClassId, setTargetClassId] = useState<number | ''>('');
  const [archiving, setArchiving] = useState(false);

  const loadClasses = () => {
    setLoading(true);
    apiFetch<ClassRow[]>('/classes')
      .then(setClassesList)
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل قائمة الأقسام',
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadClasses();
  }, []);

  const handleArchive = async () => {
    if (!classToArchive) return;
    setArchiving(true);
    setMsg(null);
    try {
      await apiFetch(`/classes/${classToArchive.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({
          moveStudentsTo: targetClassId ? Number(targetClassId) : null,
        }),
      });
      setArchiveModalOpen(false);
      setClassToArchive(null);
      setTargetClassId('');
      setMsg({ type: 'ok', text: 'تمت أرشفة القسم بنجاح.' });
      loadClasses();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل أرشفة القسم.',
      });
    } finally {
      setArchiving(false);
    }
  };

  const filteredClasses = classesList.filter(
    (cls) =>
      !q.trim() ||
      cls.code.toLowerCase().includes(q.trim().toLowerCase()) ||
      (cls.level && cls.level.toLowerCase().includes(q.trim().toLowerCase())) ||
      (cls.stream && cls.stream.toLowerCase().includes(q.trim().toLowerCase())),
  );

  const columns: DataTableColumn<ClassRow>[] = [
    {
      key: 'code',
      header: 'رمز القسم',
      render: (cls) => (
        <Link href={`/classes/${cls.id}`} className="font-bold hover:text-primary transition">
          {cls.code}
        </Link>
      ),
    },
    {
      key: 'level',
      header: 'المستوى',
      render: (cls) => <span className="text-muted-foreground">{cls.level}</span>,
    },
    {
      key: 'stream',
      header: 'الشعبة',
      render: (cls) => <span className="text-muted-foreground">{cls.stream || '—'}</span>,
    },
    {
      key: 'headcount',
      header: 'التعداد الإجمالي',
      className: 'text-center',
      render: (cls) => (
        <span className="inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-secondary-foreground">
          {cls.headcount}
        </span>
      ),
    },
    {
      key: 'boys',
      header: 'ذكور',
      className: 'text-center',
      render: (cls) => (
        <span className="text-xs font-semibold tabular-nums text-blue-700">{cls.boys}</span>
      ),
    },
    {
      key: 'girls',
      header: 'إناث',
      className: 'text-center',
      render: (cls) => (
        <span className="text-xs font-semibold tabular-nums text-pink-700">{cls.girls}</span>
      ),
    },
    {
      key: 'repeaters',
      header: 'معيدين',
      className: 'text-center',
      render: (cls) => (
        <span className="text-xs font-semibold tabular-nums text-amber-700">{cls.repeaters}</span>
      ),
    },
    {
      key: 'actions',
      header: 'إجراءات',
      render: (cls) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/classes/${cls.id}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            تفاصيل وفترات الراحة
          </Link>
          <span className="text-border">|</span>
          <Link
            href={`/students?classId=${cls.id}`}
            className="text-xs font-medium text-muted-foreground hover:underline"
          >
            قائمة التلاميذ
          </Link>
          <span className="text-border">|</span>
          <button
            type="button"
            onClick={() => {
              setClassToArchive(cls);
              setTargetClassId('');
              setArchiveModalOpen(true);
            }}
            className="text-xs font-medium text-destructive hover:underline"
          >
            أرشفة
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="الأقسام التربوية"
        description="إدارة الأفواج التربوية وفترات الراحة الأسبوعية وتعيين الأساتذة والمسؤولين."
        actions={
          <Button asChild variant="outline">
            <Link href="/professors">الأساتذة والمواد</Link>
          </Button>
        }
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

      <FilterBar>
        <div className="flex-1 max-w-sm space-y-1">
          <Label htmlFor="class-search" className="text-xs font-medium">
            بحث في الأقسام
          </Label>
          <Input
            id="class-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث بالرمز أو المستوى…"
            autoComplete="off"
          />
        </div>
      </FilterBar>

      <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
        {loading ? (
          <div className="space-y-2 rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={filteredClasses}
            rowKey={(cls) => cls.id}
            caption="الأقسام التربوية"
            empty={
              <EmptyState
                title="لا توجد أقسام مسجلة لهذا الموسم."
                description="يتم إنشاء الأقسام تلقائيًا عند استيراد قائمة التلاميذ."
                action={{
                  label: 'الانتقال إلى صفحة التلاميذ لاستيراد ملف الرقمنة',
                  href: '/students',
                }}
              />
            }
          />
        )}
      </div>

      {/* Archive Modal */}
      {archiveModalOpen && classToArchive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-background rounded-2xl max-w-md w-full p-6 shadow-xl border border-border space-y-4 text-start">
            <h3 className="text-base font-bold text-destructive">
              أرشفة القسم {classToArchive.code}
            </h3>

            {classToArchive.headcount > 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-amber-800 bg-amber-500/10 p-3 rounded-lg border border-amber-500/20">
                  يضم هذا القسم حاليًا{' '}
                  <strong className="tabular-nums">{classToArchive.headcount}</strong> تلميذ نشط.
                  يجب نقلهم إلى قسم بديل قبل تأكيد الأرشفة.
                </p>

                <div className="space-y-1">
                  <Label htmlFor="target-class" className="text-xs font-semibold">
                    نقل التلاميذ إلى قسم بديل
                  </Label>
                  <select
                    id="target-class"
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(Number(e.target.value))}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="">اختر القسم المستهدف…</option>
                    {classesList
                      .filter((c) => c.id !== classToArchive.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                هل أنت متأكد من رغبتك في أرشفة هذا القسم؟ لن يظهر في القوائم النشطة بعد الآن.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setArchiveModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={(classToArchive.headcount > 0 && !targetClassId) || archiving}
                onClick={handleArchive}
              >
                {archiving ? 'جاري الأرشفة…' : 'تأكيد الأرشفة'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ClassesPage() {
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
      <ClassesContent />
    </Suspense>
  );
}
