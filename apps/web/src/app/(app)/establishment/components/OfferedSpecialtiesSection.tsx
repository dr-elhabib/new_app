'use client';

import type { SpecialtyView } from '@oriachad/shared';
import { GraduationCap, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { OdooMany2ManyCheckboxes } from '@/components/odoo/inputs/OdooMany2ManyCheckboxes';
import { toast } from '@/components/ui/use-toast';
import { offerSavedMessage } from '@/lib/specialties-format';
import { profileService } from '@/services/profile.service';
import { specialtiesService } from '@/services/specialties.service';

interface StreamGroup {
  streamCode: string;
  streamNameAr: string;
  specialties: SpecialtyView[];
}

/** Group the catalogue by stream, keeping the catalogue's order. */
function groupByStream(catalogue: SpecialtyView[]): StreamGroup[] {
  const groups = new Map<string, StreamGroup>();
  for (const specialty of catalogue) {
    const group = groups.get(specialty.streamCode) ?? {
      streamCode: specialty.streamCode,
      streamNameAr: specialty.streamNameAr,
      specialties: [],
    };
    group.specialties.push(specialty);
    groups.set(specialty.streamCode, group);
  }
  return [...groups.values()];
}

/**
 * The specialties (تخصصات) the adviser's secondary school offers, one check list per stream.
 * Self-contained: loads the catalogue and the current offer, and saves it.
 */
export function OfferedSpecialtiesSection() {
  const [catalogue, setCatalogue] = useState<SpecialtyView[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([specialtiesService.list(), profileService.getSpecialties()])
      .then(([list, offered]) => {
        if (cancelled) return;
        setCatalogue(list);
        setSelected(offered);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'تعذر تحميل التخصصات');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo(() => groupByStream(catalogue), [catalogue]);

  const handleStreamChange = (group: StreamGroup, values: string[]) => {
    const groupIds = new Set(group.specialties.map((s) => s.id));
    const others = selected.filter((id) => !groupIds.has(id));
    setSelected([...others, ...values.map(Number)]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await profileService.saveSpecialties(selected);
      setSelected(result.offered);
      toast({
        title: offerSavedMessage(result.filledClasses),
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : 'تعذر حفظ التخصصات',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="offered-specialties-title"
      className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-border/70 flex flex-wrap items-center justify-between gap-3 bg-muted/10">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-border/60">
            <GraduationCap className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="offered-specialties-title" className="text-base font-bold text-foreground">
              التخصصات المتوفرة في المؤسسة
            </h2>
            <p className="text-xs text-muted-foreground">
              الأقسام التي لا تحمل تخصصًا تأخذ التخصص الوحيد المتوفر في شعبتها تلقائيًا
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading || loadError !== null}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0"
        >
          <Save className="size-4" aria-hidden="true" />
          <span>{saving ? 'جاري الحفظ…' : 'حفظ التخصصات'}</span>
        </button>
      </div>

      <div className="p-6">
        {loading ? (
          <p className="text-sm text-muted-foreground">جاري تحميل التخصصات…</p>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            {loadError}
          </div>
        ) : groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">لا توجد تخصصات في الكتالوج حاليًا</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {groups.map((group) => (
              <fieldset key={group.streamCode} className="space-y-3">
                <legend className="text-sm font-bold text-foreground">{group.streamNameAr}</legend>
                <OdooMany2ManyCheckboxes
                  options={group.specialties.map((s) => ({
                    value: String(s.id),
                    label: s.nameAr,
                  }))}
                  selectedValues={selected
                    .filter((id) => group.specialties.some((s) => s.id === id))
                    .map(String)}
                  onChange={(values) => handleStreamChange(group, values)}
                  disabled={saving}
                />
              </fieldset>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
