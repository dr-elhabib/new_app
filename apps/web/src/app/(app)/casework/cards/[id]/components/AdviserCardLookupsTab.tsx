import type { TechnicalCardDetail } from '@oriachad/shared';
import type { AdviserCardCatalogs, AdviserCardDraft, RelationKey } from './useAdviserCardForm';

interface AdviserCardLookupsTabProps {
  card: TechnicalCardDetail;
  draft: AdviserCardDraft;
  catalogs: AdviserCardCatalogs;
  isOwner: boolean;
  onToggleRelation: (key: RelationKey, id: number) => void;
}

interface LookupSectionItem {
  id: number;
  label: string;
}

interface LookupSectionConfig {
  key: RelationKey;
  title: string;
  emptyText: string;
  gridCols: string;
  pillClass: string;
  items: LookupSectionItem[];
  selectedIds: number[];
  readOnlyItems: LookupSectionItem[];
}

/** Lookups & objectives tab: interactive checklists for OWN/CLONE cards, read-only pills for REFERENCE. */
export function AdviserCardLookupsTab({
  card,
  draft,
  catalogs,
  isOwner,
  onToggleRelation,
}: AdviserCardLookupsTabProps) {
  const sections: LookupSectionConfig[] = [
    {
      key: 'audienceIds',
      title: 'الفئات المستهدفة',
      emptyText: 'لا توجد فئات مستهدفة مسجلة.',
      gridCols: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3',
      pillClass: 'bg-primary/10 border-primary/20 text-primary',
      items: catalogs.audiences.map((a) => ({ id: a.id, label: a.nameAr })),
      selectedIds: draft.audienceIds,
      readOnlyItems: (card.audiences ?? []).map((a) => ({ id: a.id, label: a.nameAr })),
    },
    {
      key: 'humanToolIds',
      title: 'الوسائل البشرية',
      emptyText: 'لا توجد وسائل بشرية مسجلة.',
      gridCols: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3',
      pillClass: 'bg-muted border-border text-foreground',
      items: catalogs.humanTools.map((t) => ({
        id: t.id,
        label: `${t.firstName} ${t.lastName}${t.address ? ` (${t.address})` : ''}`,
      })),
      selectedIds: draft.humanToolIds,
      readOnlyItems: (card.humanTools ?? []).map((h) => ({
        id: h.id,
        label: `${h.firstName} ${h.lastName}${h.address ? ` (${h.address})` : ''}`,
      })),
    },
    {
      key: 'diagnosisIds',
      title: 'التشخيصات المرتبطة',
      emptyText: 'لا توجد تشخيصات مسجلة.',
      gridCols: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3',
      pillClass: 'bg-muted border-border text-foreground',
      items: catalogs.diagnoses.map((d) => ({ id: d.id, label: d.titleAr })),
      selectedIds: draft.diagnosisIds,
      readOnlyItems: (card.diagnoses ?? []).map((d) => ({ id: d.id, label: d.titleAr })),
    },
    {
      key: 'officialTextIds',
      title: 'النصوص والمناشير الرسمية',
      emptyText: 'لا توجد نصوص رسمية مسجلة.',
      gridCols: 'grid-cols-1 sm:grid-cols-2',
      pillClass: 'bg-background border-border/80 text-foreground',
      items: catalogs.officialTexts.map((txt) => ({
        id: txt.id,
        label: `${txt.number ? `[${txt.number}] ` : ''}${txt.titleAr}`,
      })),
      selectedIds: draft.officialTextIds,
      readOnlyItems: (card.officialTexts ?? []).map((txt) => ({
        id: txt.id,
        label: `${txt.number ? `[${txt.number}] ` : ''}${txt.titleAr}`,
      })),
    },
  ];

  const renderFlatSection = (sec: LookupSectionConfig) => {
    if (!isOwner) {
      return (
        <div key={sec.key} className="space-y-2">
          <h3 className="text-xs font-bold text-muted-foreground">{sec.title}</h3>
          {sec.readOnlyItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">—</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {sec.readOnlyItems.map((item) => (
                <span
                  key={item.id}
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${sec.pillClass}`}
                >
                  {item.label}
                </span>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div key={sec.key} className="space-y-2.5">
        <h3 className="text-sm font-bold text-foreground">{sec.title}</h3>
        {sec.items.length === 0 ? (
          <p className="text-xs text-muted-foreground">{sec.emptyText}</p>
        ) : (
          <div className={`grid ${sec.gridCols} gap-2`}>
            {sec.items.map((item) => {
              const checked = sec.selectedIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-primary/5 border-primary font-semibold text-foreground'
                      : 'bg-background border-border/80 hover:bg-muted/40'
                  }`}
                >
                  <input
                    type="checkbox"
                    aria-label={item.label}
                    checked={checked}
                    onChange={() => onToggleRelation(sec.key, item.id)}
                    className="rounded border-input text-primary focus:ring-primary"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {renderFlatSection(sections[0]!)}

      {/* Objectives (hierarchical with subObjectives) */}
      {isOwner ? (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-foreground">الأهداف العامة</h3>
          {catalogs.objectives.length === 0 ? (
            <p className="text-xs text-muted-foreground">لا توجد أهداف عامة مسجلة.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {catalogs.objectives.map((obj) => {
                const checked = draft.objectiveIds.includes(obj.id);
                const subs = obj.subObjectives || [];
                return (
                  <div
                    key={obj.id}
                    className={`p-3 rounded-xl border transition-colors ${
                      checked
                        ? 'bg-primary/5 border-primary'
                        : 'bg-background border-border/80 hover:bg-muted/40'
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        aria-label={obj.contentAr}
                        checked={checked}
                        onChange={() => onToggleRelation('objectiveIds', obj.id)}
                        className="rounded border-input text-primary focus:ring-primary"
                      />
                      <span className={checked ? 'font-semibold text-foreground' : 'text-foreground'}>
                        {obj.contentAr}
                      </span>
                    </label>
                    {checked && subs.length > 0 && (
                      <div className="mt-2 ps-6 pt-1.5 border-t border-primary/20">
                        <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
                          الأهداف الفرعية:
                        </span>
                        <ul className="list-disc list-inside space-y-0.5 text-xs text-muted-foreground">
                          {subs.map((sub) => (
                            <li key={sub.id}>{sub.contentAr}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-muted-foreground">الأهداف العامة</h3>
          {(card.objectives?.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">—</p>
          ) : (
            <div className="space-y-2 text-xs text-foreground">
              {card.objectives!.map((o) => {
                const subs = o.subObjectives || [];
                return (
                  <div key={o.id} className="p-3 rounded-xl border border-border/80 bg-muted/20">
                    <div className="font-semibold flex items-center gap-2">
                      <span className="size-2 rounded-full bg-primary shrink-0" />
                      {o.contentAr}
                    </div>
                    {subs.length > 0 && (
                      <ul className="mt-2 ps-5 list-disc space-y-1 text-xs text-muted-foreground">
                        {subs.map((sub) => (
                          <li key={sub.id}>{sub.contentAr}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {sections.slice(1).map(renderFlatSection)}
    </div>
  );
}
