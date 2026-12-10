// To add a new analysis card part, see docs/analyses/adding-an-analysis.md
import type {
  AnalysisCardDataset,
  CardComputeInput,
  CardPart,
  CardPartProducer,
  EntityCard,
  PartsByEntity,
} from '../../schemas/analysis-cards';
import { caseworkSummaryPart } from './casework-summary-part';
import { gradesPart } from './grades-part';
import { orientationPart } from './orientation-part';
import { organizationPart } from './organization-part';
import { pastSchoolingPart } from './past-schooling-part';
import { progressiveOrientationPart } from './progressive-orientation-part';
import { termResultsPart } from './term-results-part';

export const CARD_PART_PRODUCERS: CardPartProducer[] = [
  caseworkSummaryPart,
  gradesPart,
  pastSchoolingPart,
  termResultsPart,
  orientationPart,
  progressiveOrientationPart,
  organizationPart,
];

const ESTABLISHMENT_LABEL = 'المؤسسة';

type MapKey = 'students' | 'classes' | 'levels' | 'subjects' | 'streams';

function collect<K extends string | number>(
  results: PartsByEntity[],
  scope: MapKey,
  labelOf: (key: K) => string | undefined,
  metaOf?: (key: K) => { classId?: number; classLabel?: string } | undefined,
): Record<K, EntityCard> {
  const grouped = new Map<string, CardPart[]>();
  for (const r of results) {
    const m = r[scope] as Record<string, CardPart> | undefined;
    if (!m) continue;
    for (const [k, part] of Object.entries(m)) {
      const list = grouped.get(k);
      if (list) list.push(part);
      else grouped.set(k, [part]);
    }
  }
  const out: Record<string, EntityCard> = {};
  for (const [k, parts] of grouped) {
    const key = (scope === 'subjects' ? k : Number(k)) as K;
    const meta = metaOf ? metaOf(key) : undefined;
    out[k] = {
      label: labelOf(key) ?? String(key),
      ...(meta ?? {}),
      parts: [...parts].sort((a, b) => a.order - b.order),
    };
  }
  return out as Record<K, EntityCard>;
}

/** Pure: runs every registered producer and merges parts per entity, sorted by `order`. */
export function calculateAnalysisCards(input: CardComputeInput, now: string): AnalysisCardDataset {
  const results = CARD_PART_PRODUCERS.map((p) => p.produce(input));

  const studentLabel = (id: number) => input.students.find((s) => s.id === id)?.nameAr;
  const studentMeta = (id: number) => {
    const st = input.students.find((s) => s.id === id);
    if (!st) return undefined;
    const cl = input.classes.find((c) => c.id === st.classId);
    return { classId: st.classId, classLabel: cl?.label };
  };
  const classLabel = (id: number) => input.classes.find((c) => c.id === id)?.label;
  const levelLabel = (id: number) => input.classes.find((c) => c.levelId === id)?.levelLabel;
  const streamLabel = (id: number) =>
    input.classes.find((c) => c.streamId === id)?.streamLabel ?? undefined;
  const subjectLabel = (code: string) => input.subjectNamesAr[code] ?? code;

  const establishmentParts = results
    .flatMap((r) => (r.establishment ? [r.establishment] : []))
    .sort((a, b) => a.order - b.order);

  return {
    computedAt: now,
    students: collect<number>(results, 'students', studentLabel, studentMeta),
    classes: collect<number>(results, 'classes', classLabel),
    levels: collect<number>(results, 'levels', levelLabel),
    subjects: collect<string>(results, 'subjects', subjectLabel),
    streams: collect<number>(results, 'streams', streamLabel),
    establishment: { label: ESTABLISHMENT_LABEL, parts: establishmentParts },
  };
}
