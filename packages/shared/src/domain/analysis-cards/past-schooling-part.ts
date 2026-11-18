import type {
  CardComputeInput,
  CardPart,
  CardPartProducer,
  PartsByEntity,
  PastSchoolingPartData,
} from '../../schemas/analysis-cards';
import type { Finding } from '../past-schooling/calculate';

/**
 * PAST_SCHOOLING card part: the past-schooling findings as per-entity guidance.
 * Pure: no database. LEVEL and STREAM findings must already carry numeric ids
 * (levelId / streamId), resolved by the caller; STREAM maps to the SPECIALTY scope.
 * SUBJECT and PROFESSOR findings produce no card part (only the establishment sees them).
 */

const TITLE_AR = 'المتابعة والتشخيص';

function toData(findings: Finding[]): PastSchoolingPartData {
  return {
    findings: findings.map((f) => ({ diagnosisTitleAr: f.diagnosis.titleAr, whyAr: f.whyAr })),
    diagnosisCount: new Set(findings.map((f) => f.diagnosis.id)).size,
  };
}

function bucket(findings: Finding[], kind: Finding['target']['kind']): Map<number, Finding[]> {
  const map = new Map<number, Finding[]>();
  for (const f of findings) {
    if (f.target.kind !== kind) continue;
    const id = Number(f.target.id);
    const list = map.get(id);
    if (list) list.push(f);
    else map.set(id, [f]);
  }
  return map;
}

export const pastSchoolingPart: CardPartProducer = {
  key: 'PAST_SCHOOLING',
  titleAr: TITLE_AR,
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'SPECIALTY', 'ESTABLISHMENT'],
  order: 2,
  produce(input: CardComputeInput): PartsByEntity {
    const part = (findings: Finding[]): CardPart => ({
      key: 'PAST_SCHOOLING',
      titleAr: TITLE_AR,
      order: 2,
      data: toData(findings),
    });
    const parts = (kind: Finding['target']['kind']): Record<number, CardPart> => {
      const out: Record<number, CardPart> = {};
      for (const [id, list] of bucket(input.findings, kind)) out[id] = part(list);
      return out;
    };

    return {
      students: parts('STUDENT'),
      classes: parts('CLASS'),
      levels: parts('LEVEL'),
      specialties: parts('STREAM'),
      establishment: part(input.findings),
    };
  },
};
