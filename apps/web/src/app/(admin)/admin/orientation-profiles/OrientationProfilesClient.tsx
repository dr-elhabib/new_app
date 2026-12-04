'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AdminOrientationOptionView,
  StreamProfileView,
  SubjectRow,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { fetchSubjects } from '@/lib/curriculum-data';
import { orientationAdminService } from '@/services/orientation-admin.service';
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
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-sm text-muted-foreground">جاري التحميل…</div>
      ) : groups.length === 0 ? (
        <OdooEmptyState
          title="لا توجد خيارات توجيه مطابقة."
          description="تأكد من تسجيل خيارات التوجيه في القاعدة أو عدّل عبارة البحث."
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
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
