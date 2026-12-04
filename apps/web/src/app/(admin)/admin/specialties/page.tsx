'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SpecialtyView } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { toast } from '@/components/ui/use-toast';
import { specialtiesService } from '@/services/specialties.service';
import { SpecialtyFormDialog } from './SpecialtyFormDialog';

type SpecialtyListItem = Omit<SpecialtyView, 'id'> & { id: string };

const STREAM_ORDER: Readonly<Record<string, number>> = {
  TM: 1,
  LE: 2,
};

interface StreamGroup {
  streamCode: string;
  streamNameAr: string;
  items: SpecialtyView[];
}

export default function AdminSpecialtiesPage() {
  const [specialties, setSpecialties] = useState<SpecialtyView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSpecialty, setEditingSpecialty] = useState<SpecialtyView | null>(null);
  const [retiringSpecialty, setRetiringSpecialty] = useState<SpecialtyView | null>(null);
  const [retiring, setRetiring] = useState(false);

  const loadSpecialties = useCallback(() => {
    setLoading(true);
    setError(null);
    specialtiesService
      .adminList()
      .then(setSpecialties)
      .catch((err: unknown) =>
        setError(err instanceof Error && err.message ? err.message : 'فشل تحميل التخصصات'),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadSpecialties();
  }, [loadSpecialties]);

  const openCreateDialog = () => {
    setEditingSpecialty(null);
    setDialogOpen(true);
  };

  const openEditDialog = (item: SpecialtyView) => {
    setEditingSpecialty(item);
    setDialogOpen(true);
  };

  const handleRetire = async () => {
    if (!retiringSpecialty) return;
    setRetiring(true);
    try {
      await specialtiesService.retire(retiringSpecialty.id);
      setRetiringSpecialty(null);
      loadSpecialties();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل إحالة التخصص للتقاعد',
        variant: 'destructive',
      });
    } finally {
      setRetiring(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return specialties;
    return specialties.filter(
      (s) =>
        s.nameAr.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.nameVariants.some((v) => v.toLowerCase().includes(q)),
    );
  }, [specialties, search]);

  const groups = useMemo<StreamGroup[]>(() => {
    const map = new Map<string, StreamGroup>();
    for (const item of filtered) {
      const existing = map.get(item.streamCode);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.streamCode, {
          streamCode: item.streamCode,
          streamNameAr: item.streamNameAr,
          items: [item],
        });
      }
    }
    return [...map.values()].sort(
      (a, b) => (STREAM_ORDER[a.streamCode] ?? 99) - (STREAM_ORDER[b.streamCode] ?? 99),
    );
  }, [filtered]);

  const columns: OdooListColumn<SpecialtyListItem>[] = [
    {
      key: 'orderIndex',
      label: 'الترتيب',
      render: (_val, item) => (
        <span className="font-semibold tabular-nums text-foreground">{item.orderIndex}</span>
      ),
    },
    {
      key: 'code',
      label: 'الرمز',
      render: (_val, item) => (
        <span className="font-mono text-xs text-muted-foreground">{item.code}</span>
      ),
    },
    {
      key: 'nameAr',
      label: 'التخصص',
      render: (_val, item) => <span className="font-semibold text-foreground">{item.nameAr}</span>,
    },
    {
      key: 'nameVariants',
      label: 'الصيغ البديلة',
      render: (_val, item) => (
        <span className="text-xs text-muted-foreground">{item.nameVariants.join('، ')}</span>
      ),
    },
    {
      key: 'retired',
      label: 'الحالة',
      render: (_val, item) =>
        item.retired ? (
          <span className="inline-block rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground border border-border">
            متقاعد
          </span>
        ) : (
          <span className="inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-800 border border-emerald-500/20">
            نشط
          </span>
        ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (_val, item) => {
        const original = specialties.find((s) => String(s.id) === item.id);
        return (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => original && openEditDialog(original)}
              className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs hover:bg-muted transition-colors"
            >
              تعديل
            </button>
            {!item.retired && original && (
              <button
                type="button"
                onClick={() => setRetiringSpecialty(original)}
                className="inline-flex h-7 items-center justify-center rounded-md border border-destructive/30 bg-destructive/10 text-destructive px-2.5 text-xs font-medium hover:bg-destructive/20 transition-colors"
              >
                تقاعد
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'التخصصات' }]}
        title="التخصصات"
        subtitle="إدارة دليل التخصصات حسب الشعبة (الهندسة واللغات الأجنبية)"
        searchPlaceholder="بحث بالاسم أو الرمز…"
        searchQuery={search}
        onSearchChange={setSearch}
        primaryAction={{ label: 'إضافة تخصص', onClick: openCreateDialog }}
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">جاري التحميل…</div>
      ) : groups.length === 0 ? (
        <OdooEmptyState
          title="لا توجد تخصصات مطابقة."
          description="قم بتعديل البحث أو أضف تخصصًا جديدًا."
          actionLabel="+ إضافة تخصص"
          onAction={openCreateDialog}
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.streamCode} className="space-y-2 text-start">
              <h2 className="text-base font-bold text-foreground px-1">{group.streamNameAr}</h2>
              <OdooListView<SpecialtyListItem>
                columns={columns}
                data={group.items.map((s) => ({ ...s, id: String(s.id) }))}
                emptyMessage="لا توجد تخصصات في هذه الشعبة"
              />
            </section>
          ))}
        </div>
      )}

      <OdooConfirmDialog
        open={retiringSpecialty !== null}
        onOpenChange={(open) => {
          if (!open) setRetiringSpecialty(null);
        }}
        variant="danger"
        title="تأكيد تقاعد التخصص"
        description={
          retiringSpecialty
            ? `هل أنت متأكد من إحالة تخصص «${retiringSpecialty.nameAr}» إلى التقاعد؟ لن يظهر للمستشارين في القوائم الجديدة مع بقاء السجلات السابقة.`
            : ''
        }
        confirmLabel={retiring ? 'جاري التنفيذ…' : 'تأكيد التقاعد'}
        onConfirm={handleRetire}
      />

      <SpecialtyFormDialog
        open={dialogOpen}
        specialty={editingSpecialty}
        onClose={() => setDialogOpen(false)}
        onSuccess={() => {
          setDialogOpen(false);
          loadSpecialties();
        }}
      />
    </div>
  );
}
