'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ClassRow } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

type ClassListItem = Omit<ClassRow, 'id'> & { id: string };

function ClassesContent() {
  const router = useRouter();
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

  const columns: OdooListColumn<ClassListItem>[] = [
    {
      key: 'code',
      label: 'رمز القسم',
      sortable: true,
      render: (_val, cls) => (
        <Link href={`/classes/${cls.id}`} className="font-bold hover:text-primary transition-colors">
          {cls.code}
        </Link>
      ),
    },
    {
      key: 'level',
      label: 'المستوى',
      sortable: true,
      render: (_val, cls) => <span className="text-muted-foreground">{cls.level}</span>,
    },
    {
      key: 'stream',
      label: 'الشعبة',
      sortable: true,
      render: (_val, cls) => <span className="text-muted-foreground">{cls.stream || '—'}</span>,
    },
    {
      key: 'headcount',
      label: 'التعداد الإجمالي',
      sortable: true,
      render: (_val, cls) => (
        <span className="inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-secondary-foreground">
          {cls.headcount}
        </span>
      ),
    },
    {
      key: 'boys',
      label: 'ذكور',
      sortable: true,
      render: (_val, cls) => (
        <span className="text-xs font-semibold tabular-nums text-blue-700">{cls.boys}</span>
      ),
    },
    {
      key: 'girls',
      label: 'إناث',
      sortable: true,
      render: (_val, cls) => (
        <span className="text-xs font-semibold tabular-nums text-pink-700">{cls.girls}</span>
      ),
    },
    {
      key: 'repeaters',
      label: 'معيدين',
      sortable: true,
      render: (_val, cls) => (
        <span className="text-xs font-semibold tabular-nums text-amber-700">{cls.repeaters}</span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, cls) => (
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
              const original = classesList.find((c) => c.id === Number(cls.id)) ?? null;
              setClassToArchive(original);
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
        ) : filteredClasses.length === 0 ? (
          <OdooEmptyState
            title="لا توجد أقسام مسجلة لهذا الموسم."
            description="يتم إنشاء الأقسام تلقائيًا عند استيراد قائمة التلاميذ."
            actionLabel="الانتقال إلى صفحة التلاميذ لاستيراد ملف الرقمنة"
            onAction={() => router.push('/students')}
          />
        ) : (
          <OdooListView<ClassListItem>
            columns={columns}
            data={filteredClasses.map((cls) => ({ ...cls, id: String(cls.id) }))}
            emptyMessage="لا توجد أقسام مسجلة لهذا الموسم."
          />
        )}
      </div>

      {/* Archive Modal */}
      {classToArchive && (
        <OdooConfirmDialog
          open={archiveModalOpen}
          onOpenChange={setArchiveModalOpen}
          variant="danger"
          title={`أرشفة القسم ${classToArchive.code}`}
          description={
            classToArchive.headcount > 0
              ? `يضم هذا القسم حاليًا ${classToArchive.headcount} تلميذ نشط. يجب نقلهم إلى قسم بديل قبل تأكيد الأرشفة.`
              : 'هل أنت متأكد من رغبتك في أرشفة هذا القسم؟ لن يظهر في القوائم النشطة بعد الآن.'
          }
          confirmLabel={archiving ? 'جاري الأرشفة…' : 'تأكيد الأرشفة'}
          confirmDisabled={(classToArchive.headcount > 0 && !targetClassId) || archiving}
          onConfirm={handleArchive}
        >
          {classToArchive.headcount > 0 && (
            <div className="space-y-2 pt-2">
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
          )}
        </OdooConfirmDialog>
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
