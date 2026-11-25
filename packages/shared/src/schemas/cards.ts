import { z } from 'zod';
import { AnalysisCode, SchoolType, Term, TimeType } from '../domain/enums';
import type {
  AudienceDto,
  CardDiagnosisDto,
  GeneralObjectiveDto,
  HumanToolDto,
  OfficialTextDto,
  TcCategoryDto,
} from './card-lookups';

export const cardStepKindSchema = z.enum([
  'MANUAL',
  'SCREEN_LINK',
  'DOWNLOAD',
  'OPEN_ANALYSIS',
  'CHECK',
  'LESSON_PLAN',
]);
export type CardStepKind = z.infer<typeof cardStepKindSchema>;

/** Automatic checks a CHECK step can point at; the step ticks itself when it passes. */
export const StepCheck = {
  GRADES_COMPLETE: 'grades.complete',
  PREVIOUS_YEAR_GRADES_IMPORTED: 'grades.previousYearImported',
  STUDENTS_IMPORTED: 'students.imported',
  INTERVIEWS_LOGGED: 'interviews.logged',
  GROUPS_CREATED: 'groups.created',
} as const;
export type StepCheck = (typeof StepCheck)[keyof typeof StepCheck];

export interface StepKindOption {
  value: CardStepKind;
  labelAr: string;
}

/** Display catalog for card step kinds, shared by admin and adviser card editors. */
export const STEP_KIND_OPTIONS: readonly StepKindOption[] = [
  { value: 'MANUAL', labelAr: 'إجراء يدوي' },
  { value: 'SCREEN_LINK', labelAr: 'فتح شاشة' },
  { value: 'DOWNLOAD', labelAr: 'تحميل ملف / استمارة' },
  { value: 'OPEN_ANALYSIS', labelAr: 'فتح التحليل' },
  { value: 'CHECK', labelAr: 'تحقق تلقائي' },
  { value: 'LESSON_PLAN', labelAr: 'مخطط حصة إعلامية' },
] as const;

export interface StepCheckOption {
  value: StepCheck;
  labelAr: string;
  supportsTerm: boolean;
}

/** Display catalog for automatic CHECK targets and whether they accept a `?term=` parameter. */
export const STEP_CHECK_OPTIONS: readonly StepCheckOption[] = [
  {
    value: StepCheck.GRADES_COMPLETE,
    labelAr: 'اكتمال إدخال العلامات لجميع الأقسام',
    supportsTerm: true,
  },
  {
    value: StepCheck.PREVIOUS_YEAR_GRADES_IMPORTED,
    labelAr: 'استيراد نقاط السنة الماضية (قسم واحد على الأقل)',
    supportsTerm: false,
  },
  {
    value: StepCheck.STUDENTS_IMPORTED,
    labelAr: 'استيراد قائمة التلاميذ',
    supportsTerm: false,
  },
  {
    value: StepCheck.INTERVIEWS_LOGGED,
    labelAr: 'تسجيل مقابلات إرشادية منجزة',
    supportsTerm: false,
  },
  {
    value: StepCheck.GROUPS_CREATED,
    labelAr: 'تشكيل أفواج المتابعة',
    supportsTerm: false,
  },
] as const;

export interface ScreenLinkOption {
  value: string;
  labelAr: string;
}

/** Display catalog for internal routes a SCREEN_LINK step can point to. */
export const SCREEN_LINK_OPTIONS: readonly ScreenLinkOption[] = [
  { value: '/data/students', labelAr: 'التلاميذ' },
  { value: '/data/classes', labelAr: 'الأقسام' },
  { value: '/data/professors', labelAr: 'الأساتذة' },
  { value: '/data/grades', labelAr: 'النقاط' },
  { value: '/data/grades/import', labelAr: 'استيراد النقاط' },
  { value: '/casework/interviews', labelAr: 'المقابلات' },
  { value: '/casework/follow-ups', labelAr: 'المتابعات' },
  { value: '/casework/groups', labelAr: 'الأفواج' },
  { value: '/casework/catalogue', labelAr: 'دليل التشخيص' },
  { value: '/program/year', labelAr: 'البرنامج السنوي' },
  { value: '/program/week', labelAr: 'البرنامج الأسبوعي' },
  { value: '/planning/journal', labelAr: 'سجل النشاطات' },
  { value: '/analyses', labelAr: 'مركز التوجيه والتحاليل' },
] as const;

/** A step target, parsed. MANUAL / DOWNLOAD / LESSON_PLAN keep free text. */
export type StepTarget =
  | { kind: 'OPEN_ANALYSIS'; analysis: AnalysisCode; term?: Term }
  | { kind: 'CHECK'; check: StepCheck; term?: Term }
  | { kind: 'SCREEN_LINK'; route: string }
  | { kind: 'MANUAL' | 'DOWNLOAD' | 'LESSON_PLAN'; text: string | null };

const TERMS: readonly string[] = Object.values(Term);
const ANALYSIS_CODES: readonly string[] = Object.values(AnalysisCode);
const STEP_CHECKS: readonly string[] = Object.values(StepCheck);

/** Splits `CODE` or `CODE?term=T1` into its parts; null when the suffix is not a valid term. */
function splitTerm(target: string): { head: string; term?: Term } | null {
  const [head = '', query, ...rest] = target.split('?');
  if (query === undefined) return { head };
  const m = /^term=(.+)$/.exec(query);
  if (rest.length > 0 || !m || !TERMS.includes(m[1]!)) return null;
  return { head, term: m[1] as Term };
}

/** Parses a step's `target` for its kind; returns null when it is not valid. */
export function parseStepTarget(
  kind: CardStepKind,
  target: string | null | undefined,
): StepTarget | null {
  const t = target?.trim() || null;
  switch (kind) {
    case 'OPEN_ANALYSIS': {
      const p = t ? splitTerm(t) : null;
      if (!p || !ANALYSIS_CODES.includes(p.head)) return null;
      return { kind, analysis: p.head as AnalysisCode, ...(p.term ? { term: p.term } : {}) };
    }
    case 'CHECK': {
      const p = t ? splitTerm(t) : null;
      if (!p || !STEP_CHECKS.includes(p.head)) return null;
      return { kind, check: p.head as StepCheck, ...(p.term ? { term: p.term } : {}) };
    }
    case 'SCREEN_LINK':
      return t && t.startsWith('/') && !/\s/.test(t) ? { kind, route: t } : null;
    default:
      return { kind, text: t };
  }
}

/** Formats a parsed target back to the stored string. */
export function formatStepTarget(target: StepTarget): string | null {
  switch (target.kind) {
    case 'OPEN_ANALYSIS':
      return target.term ? `${target.analysis}?term=${target.term}` : target.analysis;
    case 'CHECK':
      return target.term ? `${target.check}?term=${target.term}` : target.check;
    case 'SCREEN_LINK':
      return target.route;
    default:
      return target.text;
  }
}

function refineStepTarget(
  val: { kind: CardStepKind; target?: string | null },
  ctx: z.RefinementCtx,
): void {
  if (parseStepTarget(val.kind, val.target) === null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['target'],
      message: 'الهدف غير صالح لنوع هذه الخطوة',
    });
  }
}

/** Validates `target` against `kind`; the card step schema applies the same check. */
export const stepTargetSchema = z
  .object({
    kind: cardStepKindSchema,
    target: z.string().max(200).nullable().optional(),
  })
  .superRefine(refineStepTarget);

export const schoolTypeOrAllSchema = z.enum([
  SchoolType.PRIMARY,
  SchoolType.MIDDLE,
  SchoolType.SECONDARY,
  'ALL',
]);
export type SchoolTypeOrAll = z.infer<typeof schoolTypeOrAllSchema>;

export const publicationTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ALL') }),
  z.object({ kind: z.literal('SCHOOL_TYPE'), schoolType: z.nativeEnum(SchoolType) }),
  z.object({ kind: z.literal('ADVISERS'), userIds: z.array(z.number().int().positive()) }),
]);
export type PublicationTarget = z.infer<typeof publicationTargetSchema>;

export interface PublishReport {
  copied: number;
  notified: number;
  skipped: number;
}

export interface CardChangelogEntry {
  version: number;
  noteAr: string;
  at: string;
}

export const cardStepSchema = z
  .object({
    position: z.number().int().min(1),
    titleAr: z.string().min(1).max(255),
    kind: cardStepKindSchema,
    target: z.string().max(200).nullable().optional(),
    dependsOnPositions: z.array(z.number().int().min(1)).default([]),
  })
  .superRefine(refineStepTarget);

export type CardStepInput = z.infer<typeof cardStepSchema>;

export const createCardSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, 'يجب أن يتكون الرمز من أحرف لاتينية كبيرة وأرقام و _ أو - فقط')
    .optional(),
  titleAr: z.string().min(1).max(255),
  category: z.string().min(1).max(40).optional(),
  categoryId: z.number().int().positive().optional(),
  audience: schoolTypeOrAllSchema,
  timeType: z.nativeEnum(TimeType).default(TimeType.TEMPORARY),
  isPermanent: z.boolean().optional(),
  materielToots: z.string().max(5000).nullable().optional(),
  feedback: z.string().max(5000).nullable().optional(),
  image: z.string().max(500).nullable().optional(),
  audienceIds: z.array(z.number().int().positive()).default([]),
  objectiveIds: z.array(z.number().int().positive()).default([]),
  humanToolIds: z.array(z.number().int().positive()).default([]),
  diagnosisIds: z.array(z.number().int().positive()).default([]),
  officialTextIds: z.array(z.number().int().positive()).default([]),
  runMonth: z.number().int().min(1).max(12).nullable().optional(),
  runWeek: z.number().int().min(1).max(4).nullable().optional(),
  steps: z.array(cardStepSchema).default([]),
});

export type CreateCardInput = z.infer<typeof createCardSchema>;
/** What a client sends to `POST /admin/cards`: defaulted fields (steps, lookups, timeType) may be omitted. */
export type CreateCardRequest = z.input<typeof createCardSchema>;

export const updateCardSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, 'يجب أن يتكون الرمز من أحرف لاتينية كبيرة وأرقام و _ أو - فقط')
    .optional(),
  titleAr: z.string().min(1).max(255),
  category: z.string().min(1).max(40).optional(),
  categoryId: z.number().int().positive().optional(),
  audience: schoolTypeOrAllSchema,
  timeType: z.nativeEnum(TimeType).optional(),
  isPermanent: z.boolean().optional(),
  materielToots: z.string().max(5000).nullable().optional(),
  feedback: z.string().max(5000).nullable().optional(),
  image: z.string().max(500).nullable().optional(),
  audienceIds: z.array(z.number().int().positive()).optional(),
  objectiveIds: z.array(z.number().int().positive()).optional(),
  humanToolIds: z.array(z.number().int().positive()).optional(),
  diagnosisIds: z.array(z.number().int().positive()).optional(),
  officialTextIds: z.array(z.number().int().positive()).optional(),
  runMonth: z.number().int().min(1).max(12).nullable().optional(),
  runWeek: z.number().int().min(1).max(4).nullable().optional(),
  steps: z.array(cardStepSchema),
});
export type UpdateCardInput = z.infer<typeof updateCardSchema>;
/** What a client sends to `PUT /admin/cards/:id`. */
export type UpdateCardRequest = z.input<typeof updateCardSchema>;

export const publishCardSchema = z.object({
  noteAr: z.string().min(1).max(500),
  target: publicationTargetSchema,
});
export type PublishCardInput = z.infer<typeof publishCardSchema>;

export interface ReferenceCardStepDto {
  id: number;
  position: number;
  titleAr: string;
  kind: CardStepKind;
  target: string | null;
  dependsOnPositions: number[];
}

export interface ReferenceCardDto {
  id: number;
  code: string;
  titleAr: string;
  category: string;
  categoryId?: number | null;
  categoryLookup?: TcCategoryDto | null;
  audience: SchoolTypeOrAll;
  timeType: TimeType;
  isPermanent?: boolean;
  materielToots?: string | null;
  feedback?: string | null;
  image?: string | null;
  runMonth?: number | null;
  runWeek?: number | null;
  version: number;
  publishedVersion: number | null;
  changelog: CardChangelogEntry[];
  archivedAt: string | null;
  steps: ReferenceCardStepDto[];
  audiences?: AudienceDto[];
  objectives?: GeneralObjectiveDto[];
  humanTools?: HumanToolDto[];
  diagnoses?: CardDiagnosisDto[];
  officialTexts?: OfficialTextDto[];
}

// --- Technical cards (adviser copies) ---

export type TechnicalCardOrigin = 'REFERENCE' | 'CLONE' | 'OWN';

export const technicalCardStepSchema = z
  .object({
    position: z.number().int().min(1),
    titleAr: z.string().min(1).max(255),
    kind: cardStepKindSchema,
    target: z.string().max(200).nullable().optional(),
    dependsOnPositions: z.array(z.number().int().min(1)).default([]),
  })
  .superRefine(refineStepTarget);

export const createTechnicalCardSchema = z.object({
  titleAr: z.string().min(1).max(255),
  category: z.string().min(1).max(40).optional(),
  categoryId: z.number().int().positive().optional(),
  timeType: z.nativeEnum(TimeType).default(TimeType.TEMPORARY),
  isPermanent: z.boolean().optional(),
  materielToots: z.string().max(5000).nullable().optional(),
  feedback: z.string().max(5000).nullable().optional(),
  image: z.string().max(500).nullable().optional(),
  audienceIds: z.array(z.number().int().positive()).default([]),
  objectiveIds: z.array(z.number().int().positive()).default([]),
  humanToolIds: z.array(z.number().int().positive()).default([]),
  diagnosisIds: z.array(z.number().int().positive()).default([]),
  officialTextIds: z.array(z.number().int().positive()).default([]),
  runMonth: z.number().int().min(1).max(12).nullable().optional(),
  runWeek: z.number().int().min(1).max(4).nullable().optional(),
  plannedStart: z.string().nullable().optional(),
  plannedEnd: z.string().nullable().optional(),
  steps: z.array(technicalCardStepSchema).default([]),
});
export type CreateTechnicalCardInput = z.infer<typeof createTechnicalCardSchema>;
/** What a client sends to `POST /cards`: defaulted fields (lookups, timeType) may be omitted. */
export type CreateTechnicalCardRequest = z.input<typeof createTechnicalCardSchema>;

export const updateTechnicalCardSchema = z.object({
  titleAr: z.string().min(1).max(255),
  category: z.string().min(1).max(40).optional(),
  categoryId: z.number().int().positive().optional(),
  timeType: z.nativeEnum(TimeType).optional(),
  isPermanent: z.boolean().optional(),
  materielToots: z.string().max(5000).nullable().optional(),
  feedback: z.string().max(5000).nullable().optional(),
  image: z.string().max(500).nullable().optional(),
  audienceIds: z.array(z.number().int().positive()).optional(),
  objectiveIds: z.array(z.number().int().positive()).optional(),
  humanToolIds: z.array(z.number().int().positive()).optional(),
  diagnosisIds: z.array(z.number().int().positive()).optional(),
  officialTextIds: z.array(z.number().int().positive()).optional(),
  runMonth: z.number().int().min(1).max(12).nullable().optional(),
  runWeek: z.number().int().min(1).max(4).nullable().optional(),
  steps: z.array(technicalCardStepSchema),
  plannedStart: z.string().nullable().optional(),
  plannedEnd: z.string().nullable().optional(),
});
export type UpdateTechnicalCardInput = z.infer<typeof updateTechnicalCardSchema>;
/** What a client sends to `PUT /cards/:id`. */
export type UpdateTechnicalCardRequest = z.input<typeof updateTechnicalCardSchema>;

export interface TechnicalCardStepDto {
  id: number;
  position: number;
  titleAr: string;
  kind: CardStepKind;
  target: string | null;
  dependsOnPositions: number[];
  origin: 'REFERENCE' | 'OWN';
}

export interface TechnicalCardRow {
  id: number;
  titleAr: string;
  category: string;
  categoryId?: number | null;
  origin: TechnicalCardOrigin;
  timeType?: TimeType;
  isPermanent?: boolean;
  runMonth?: number | null;
  runWeek?: number | null;
  isModified: boolean;
  updateAvailable: boolean;
  stepsCount: number;
  audiences?: AudienceDto[];
}

export interface TechnicalCardDetail {
  id: number;
  adviserId: number;
  schoolYearId: number;
  sourceCardId: number | null;
  sourceVersion: number | null;
  isModified: boolean;
  origin: TechnicalCardOrigin;
  titleAr: string;
  category: string;
  categoryId?: number | null;
  categoryLookup?: TcCategoryDto | null;
  timeType: TimeType;
  isPermanent?: boolean;
  materielToots?: string | null;
  feedback?: string | null;
  image?: string | null;
  runMonth?: number | null;
  runWeek?: number | null;
  plannedStart: string | null;
  plannedEnd: string | null;
  steps: TechnicalCardStepDto[];
  audiences?: AudienceDto[];
  objectives?: GeneralObjectiveDto[];
  humanTools?: HumanToolDto[];
  diagnoses?: CardDiagnosisDto[];
  officialTexts?: OfficialTextDto[];
  /** Source reference card has a newer published version (REFERENCE copies only). */
  updateAvailable: boolean;
  /** The source reference card's changelog, shown in the reset confirm; empty for own cards and clones. */
  changelog: Array<{ version: number; noteAr: string; at: string }>;
}
