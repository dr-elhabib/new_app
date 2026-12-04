'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type AdminOrientationOptionView,
  ORIENTATION_OPTION_TYPE_AR,
  type StreamProfileView,
  type SubjectRow,
} from '@oriachad/shared';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { fetchSubjects } from '@/lib/curriculum-data';
import { orientationAdminService } from '@/services/orientation-admin.service';
import { OrientationOptionFormDialog } from './OrientationOptionFormDialog';
import { OrientationOptionProfileCard } from './OrientationOptionProfileCard';

interface OptionGroup {
  key: string;
  labelAr: string;
  items: AdminOrientationOptionView[];
}

const GROUP_LABELS: Readonly<Record<string, string>> = {
  '4AM:': 'السنة الرابعة متوسط (4AM)',
  '1AS:ST': 'الأولى ثانوي — جذع مشترك علوم وتكنولوجيا (1AS - ST)',
  '1AS:L': 'الأولى ثانوي — جذع مشترك آداب (1AS - L)',
};

function groupLabelFor(levelCode: string, sourceStreamCode: string | null): string {
  const key = `${levelCode}:${sourceStreamCode ?? ''}`;
  return GROUP_LABELS[key] ?? (sourceStreamCode ? `${levelCode} — ${sourceStreamCode}` : levelCode);
}

export function OrientationProfilesClient() {
  const [options, setOptions] = useState<AdminOrientationOptionView[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  /** The option the dialog edits; `null` with the dialog open adds a new one. */
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminOrientationOptionView | null>(null);
  const [deleting, setDeleting] = useState<AdminOrientationOptionView | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadAll = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([orientationAdminService.listOptions(), fetchSubjects()])
      .then(([opts, subjs]) => {
        setOptions(opts);
        setSubjects(subjs);
      })
      .catch((err: unknown) =>
        setError(err instanceof Error && err.message ? err.message : 'فشل تحميل خيارات التوجيه.'),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleProfileSaved = useCallback((optionId: number, profile: StreamProfileView) => {
    setOptions((prev) =>
      prev.map((item) => (item.id === optionId ? { ...item, profile } : item)),
    );
  }, []);

  const openForm = useCallback((option: AdminOrientationOptionView | null) => {
    setEditing(option);
    setFormOpen(true);
  }, []);

  const handleOptionSaved = useCallback((saved: AdminOrientationOptionView) => {
    setOptions((prev) => {
      const exists = prev.some((o) => o.id === saved.id);
      return exists ? prev.map((o) => (o.id === saved.id ? saved : o)) : [...prev, saved];
    });
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await orientationAdminService.deleteOption(deleting.id);
      setOptions((prev) => prev.filter((o) => o.id !== deleting.id));
      setDeleting(null);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'تعذر حذف الخيار.');
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  }, [deleting]);

  const vocationalOptions = useMemo(() => options.filter((o) => o.type !== 'STREAM'), [options]);

  const streamOptions = useMemo(
    () => options.filter((o) => o.type === 'STREAM'),
    [options],
  );

  const vocationalCount = useMemo(
    () => options.filter((o) => o.type !== 'STREAM').length,
    [options],
  );

  const filteredStreamOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return streamOptions;
    return streamOptions.filter(
      (o) =>
        o.nameAr.toLowerCase().includes(q) ||
        o.levelCode.toLowerCase().includes(q) ||
        (o.sourceStreamCode?.toLowerCase().includes(q) ?? false) ||
        (o.targetStreamNameAr?.toLowerCase().includes(q) ?? false) ||
        (o.targetSpecialtyNameAr?.toLowerCase().includes(q) ?? false),
    );
  }, [streamOptions, search]);

  const groups = useMemo<OptionGroup[]>(() => {
    const map = new Map<string, OptionGroup>();
    for (const item of filteredStreamOptions) {
      const key = `${item.levelCode}:${item.sourceStreamCode ?? ''}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(key, {
          key,
          labelAr: groupLabelFor(item.levelCode, item.sourceStreamCode),
          items: [item],
        });
      }
    }
    return [...map.values()];
  }, [filteredStreamOptions]);

  const configuredCount = useMemo(
    () => streamOptions.filter((o) => o.profile !== null).length,
    [streamOptions],
  );

  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'ملمح شعب التوجيه' }]}
        title="ملمح شعب التوجيه"
        subtitle="ضبط عتبات القبول الافتراضية والمواد المميزة ومعاملاتها لكل خيار توجيه"
        searchPlaceholder="بحث باسم الشعبة أو التخصص أو المستوى…"
        searchQuery={search}
        onSearchChange={setSearch}
        primaryAction={{ label: 'إضافة خيار', onClick: () => openForm(null), icon: <Plus className="size-4" aria-hidden="true" /> }}
      />

      {!loading && streamOptions.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="rounded-full border border-border bg-card px-3 py-1 font-medium text-foreground">
            الشعب المضبوطة: {configuredCount} / {streamOptions.length}
          </span>
          {vocationalCount > 0 && (
            <span className="rounded-full border border-border bg-muted/40 px-3 py-1">
              خيارات مهنية بدون ملمح: {vocationalCount}
            </span>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="إخفاء"
            className="font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-sm text-muted-foreground">جاري التحميل…</div>
      ) : groups.length === 0 ? (
        <OdooEmptyState
          title={options.length === 0 ? 'لا توجد خيارات توجيه بعد.' : 'لا توجد شعب مطابقة.'}
          description={
            options.length === 0
              ? 'أضف ما يمكن أن يرغب فيه تلاميذ كل مستوى بزر «إضافة خيار»، ثم اضبط ملمح كل شعبة.'
              : 'عدّل عبارة البحث.'
          }
        />
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.key} className="space-y-3 text-start">
              <h2 className="border-b border-border pb-2 text-base font-bold text-foreground">
                {group.labelAr}
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {group.items.map((option) => {
                  const siblingOptions =
                    option.targetSpecialtyId !== null && option.targetStreamId !== null
                      ? streamOptions.filter(
                          (other) =>
                            other.id !== option.id &&
                            other.targetSpecialtyId !== null &&
                            other.targetStreamId === option.targetStreamId &&
                            other.profile !== null,
                        )
                      : [];
                  return (
                    <OrientationOptionProfileCard
                      key={option.id}
                      option={option}
                      subjects={subjects}
                      siblingOptions={siblingOptions}
                      onProfileSaved={handleProfileSaved}
                      onEdit={openForm}
                      onDelete={setDeleting}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {!loading && vocationalOptions.length > 0 && (
        <section aria-labelledby="vocational-title" className="space-y-3 text-start">
          <h2 id="vocational-title" className="border-b border-border pb-2 text-base font-bold text-foreground">
            الخيارات المهنية (دون ملمح ولا مقاعد)
          </h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {vocationalOptions.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <span>
                  {o.nameAr}
                  <span className="ms-2 text-xs text-muted-foreground">
                    {groupLabelFor(o.levelCode, o.sourceStreamCode)} · {ORIENTATION_OPTION_TYPE_AR[o.type]}
                  </span>
                </span>
                <span className="flex gap-1">
                  <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => openForm(o)}>
                    <Pencil className="size-3.5" aria-hidden="true" />
                    <span>تعديل</span>
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs text-destructive" onClick={() => setDeleting(o)}>
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span>حذف</span>
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <OrientationOptionFormDialog open={formOpen} onOpenChange={setFormOpen} option={editing} onSaved={handleOptionSaved} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="حذف خيار التوجيه"
        description={deleting ? `سيُحذف «${deleting.nameAr}» وملمحه. لا يمكن حذف خيار سجّل له تلاميذ رغبات.` : undefined}
        confirmLabel="حذف"
        destructive
        busy={deleteBusy}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
