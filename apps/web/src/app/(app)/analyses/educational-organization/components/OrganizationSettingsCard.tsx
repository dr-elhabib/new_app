'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Save, Settings2 } from 'lucide-react';
import {
  type OrganizationDefaults,
  type OrganizationRow,
  type OrganizationRowSettings,
  type OrganizationSettingsBody,
  organizationSettingsBodySchema,
  type OrganizationSettingsRequest,
  type OrganizationSettingsView,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { FeedersSection } from './settings/FeedersSection';
import { FlowsSection } from './settings/FlowsSection';
import { GeneralSection } from './settings/GeneralSection';
import { GroupsSection } from './settings/GroupsSection';
import { MovementsSection } from './settings/MovementsSection';
import { RulesSection } from './settings/RulesSection';

type SectionKey = 'general' | 'rules' | 'groups' | 'feeders' | 'movements' | 'flows';

export function OrganizationSettingsCard({
  settings,
  rows,
  defaults,
  schoolType,
  readOnly,
  defaultOpen = false,
  initialSection = 'general',
  onSave,
  onDraftChange,
}: {
  settings: OrganizationSettingsView;
  rows: OrganizationRow[];
  defaults: OrganizationDefaults;
  schoolType: 'MIDDLE' | 'SECONDARY';
  readOnly: boolean;
  defaultOpen?: boolean;
  initialSection?: SectionKey;
  onSave: (body: OrganizationSettingsRequest, version: number) => Promise<boolean>;
  onDraftChange?: (body: OrganizationSettingsBody) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [section, setSection] = useState<SectionKey>(initialSection);
  const [draft, setDraft] = useState<OrganizationSettingsBody>(settings.body);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (defaultOpen) {
      setOpen(true);
    }
  }, [defaultOpen]);

  const updateDraft = (next: OrganizationSettingsBody) => {
    setDraft(next);
    setValidationError(null);
    onDraftChange?.(next);
  };

  const updateRow = (key: string, nextRow: OrganizationRowSettings) => {
    updateDraft({
      ...draft,
      rows: { ...draft.rows, [key]: nextRow },
    });
  };

  const applyLevel = (levelCode: string, source: OrganizationRowSettings) => {
    const nextRows = { ...draft.rows };
    for (const r of rows) {
      if (r.levelCode === levelCode) {
        nextRows[r.key] = {
          ...(nextRows[r.key] ?? source),
          admissionAverage: source.admissionAverage,
          maxAge: source.maxAge,
          maxRepeats: source.maxRepeats,
        };
      }
    }
    updateDraft({ ...draft, rows: nextRows });
  };

  const handleSave = async () => {
    const parsed = organizationSettingsBodySchema.safeParse(draft);
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'يرجى مراجعة حقول الإعدادات');
      return;
    }
    await onSave(parsed.data, settings.version);
  };

  const rulesCompleteCount = rows.filter(
    (r) => (draft.rows[r.key]?.maxAge ?? defaults.rows[r.key]?.maxAge ?? null) !== null,
  ).length;

  const sections: ReadonlyArray<{ key: SectionKey; label: string }> = [
    { key: 'general', label: 'عام' },
    { key: 'rules', label: `قواعد الانتقال (${rulesCompleteCount}/${rows.length})` },
    { key: 'groups', label: 'الأفواج' },
    { key: 'feeders', label: `المؤسسات المغذية (${draft.feeders.length})` },
    { key: 'movements', label: 'الحركات' },
    ...(schoolType === 'SECONDARY' ? [{ key: 'flows' as const, label: 'مصفوفة التدفق' }] : []),
  ];

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-center gap-2 text-sm font-bold text-slate-900"
        >
          <Settings2 className="size-4 text-slate-600" aria-hidden="true" />
          <span>إعدادات التنظيم التربوي</span>
          {open ? (
            <ChevronUp className="size-4 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4 text-slate-400" aria-hidden="true" />
          )}
        </button>

        {open && !readOnly && (
          <Button
            type="button"
            onClick={() => void handleSave()}
            className="h-8 gap-1.5 rounded-xl bg-[#1E293B] text-white hover:bg-[#0F172A] text-xs"
          >
            <Save className="size-3.5" aria-hidden="true" />
            <span>حفظ الإعدادات</span>
          </Button>
        )}
      </div>

      {open && (
        <div className="space-y-4 border-t border-slate-100 p-4">
          {validationError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {validationError}
            </p>
          )}

          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-2">
            {sections.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSection(s.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  section === s.key
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-slate-50 text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {section === 'general' && (
            <GeneralSection
              general={draft.general}
              disabled={readOnly}
              onChange={(general) => updateDraft({ ...draft, general })}
            />
          )}
          {section === 'rules' && (
            <RulesSection
              rows={rows}
              rowSettings={draft.rows}
              defaults={defaults}
              disabled={readOnly}
              onChangeRow={updateRow}
              onApplyLevel={applyLevel}
            />
          )}
          {section === 'groups' && (
            <GroupsSection
              rows={rows}
              rowSettings={draft.rows}
              defaults={defaults}
              disabled={readOnly}
              onChangeRow={updateRow}
            />
          )}
          {section === 'feeders' && (
            <FeedersSection
              schoolType={schoolType}
              feeders={draft.feeders}
              disabled={readOnly}
              onChange={(feeders) => updateDraft({ ...draft, feeders })}
            />
          )}
          {section === 'movements' && (
            <MovementsSection
              rows={rows}
              rowSettings={draft.rows}
              defaults={defaults}
              disabled={readOnly}
              onChangeRow={updateRow}
            />
          )}
          {section === 'flows' && schoolType === 'SECONDARY' && (
            <FlowsSection
              rows={rows}
              flows={draft.flows}
              defaults={defaults}
              rowSettings={draft.rows}
              disabled={readOnly}
              onChangeFlow={(src, target, rate) =>
                updateDraft({
                  ...draft,
                  flows: {
                    ...draft.flows,
                    [src]: { ...(draft.flows[src] ?? {}), [target]: rate },
                  },
                })
              }
            />
          )}
        </div>
      )}
    </section>
  );
}
