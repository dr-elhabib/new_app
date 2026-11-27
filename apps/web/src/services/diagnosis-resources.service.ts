import type {
  CreateDiagnosisCategoryInput,
  CreateDirectionShedInput,
  CreateRequiredProcedureInput,
  CreateSupportCounselorInput,
  CreateSupportStudentInput,
  DiagnosisCategoryDto,
  DiagnosisResourceIdsInput,
  DirectionShedDto,
  RequiredProcedureDto,
  SupportCounselorDto,
  SupportStudentDto,
  UpdateDiagnosisCategoryInput,
  UpdateDirectionShedInput,
  UpdateRequiredProcedureInput,
  UpdateSupportCounselorInput,
  UpdateSupportStudentInput,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** The four kinds of support resource a diagnosis (and an interview) can attach. */
export type ResourceCategoryType = 'student' | 'counselor' | 'procedure' | 'direction';

/** What each category's endpoints return. */
export interface ResourceDtoByCategory {
  student: SupportStudentDto;
  counselor: SupportCounselorDto;
  procedure: RequiredProcedureDto;
  direction: DirectionShedDto;
}

/** What each category's create endpoint accepts. */
export interface ResourceCreateInputByCategory {
  student: CreateSupportStudentInput;
  counselor: CreateSupportCounselorInput;
  procedure: CreateRequiredProcedureInput;
  direction: CreateDirectionShedInput;
}

/** What each category's update endpoint accepts. */
export interface ResourceUpdateInputByCategory {
  student: UpdateSupportStudentInput;
  counselor: UpdateSupportCounselorInput;
  procedure: UpdateRequiredProcedureInput;
  direction: UpdateDirectionShedInput;
}

/** Categories whose resources are files that admins publish to every adviser. */
export type PublishableResourceCategory = 'student' | 'counselor';

/**
 * A catalog resource as the selection dialog displays it — the union of the four DTOs'
 * fields, so one list can render any category.
 */
export interface CatalogItem {
  id: number;
  nameAr: string;
  url?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  isPublished?: boolean;
  badge?: string | null;
  badgeSub?: string | null;
  description?: string | null;
  goal?: string | null;
  method?: string | null;
  tool?: string | null;
  axesTitle?: string | null;
  axes?: string[] | null;
  tip?: string | null;
  party?: string | null;
  timing?: string | null;
  registry?: string | null;
  steps?: string[] | null;
  notice?: string | null;
  sec1Title?: string | null;
  sec1Desc?: string | null;
  sec2Title?: string | null;
  sec2Desc?: string | null;
}

/**
 * One row per category (clean-code-frontend §7 "O"): adding a category is one entry here,
 * not an edit in every screen. `segment` is the URL path segment under `/admin/`.
 */
export const RESOURCE_CATEGORIES = {
  student: { segment: 'support-students', snapshotField: 'supportStudents' },
  counselor: { segment: 'support-counselors', snapshotField: 'supportCounselors' },
  procedure: { segment: 'required-procedures', snapshotField: 'requiredProcedures' },
  direction: { segment: 'direction-sheds', snapshotField: 'directionSheds' },
} as const satisfies Record<ResourceCategoryType, { segment: string; snapshotField: string }>;

/** A category's URL segment, e.g. `'support-students'`. */
export type ResourceSegment = (typeof RESOURCE_CATEGORIES)[ResourceCategoryType]['segment'];

/** Reverse of `RESOURCE_CATEGORIES`; `Record` makes the compiler require every segment. */
const CATEGORY_BY_SEGMENT: Record<ResourceSegment, ResourceCategoryType> = {
  'support-students': 'student',
  'support-counselors': 'counselor',
  'required-procedures': 'procedure',
  'direction-sheds': 'direction',
};

/** The category a URL segment names. */
export const categoryFromSegment = (segment: ResourceSegment): ResourceCategoryType =>
  CATEGORY_BY_SEGMENT[segment];

const base = (category: ResourceCategoryType) => `/admin/${RESOURCE_CATEGORIES[category].segment}`;

export const diagnosisResourcesService = {
  /** Every resource of one category in the catalog, optionally filtered by `q`. */
  list: <C extends ResourceCategoryType>(category: C, q?: string) =>
    apiFetch<ResourceDtoByCategory[C][]>(
      `${base(category)}${q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`,
    ),

  create: <C extends ResourceCategoryType>(category: C, input: ResourceCreateInputByCategory[C]) =>
    apiFetch<ResourceDtoByCategory[C]>(base(category), {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  update: <C extends ResourceCategoryType>(
    category: C,
    id: number,
    input: ResourceUpdateInputByCategory[C],
  ) =>
    apiFetch<ResourceDtoByCategory[C]>(`${base(category)}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  archive: (category: ResourceCategoryType, id: number) =>
    apiFetch<void>(`${base(category)}/${id}/archive`, { method: 'POST' }),

  /** Accept an adviser-suggested file resource and publish it to every adviser. */
  publish: (category: PublishableResourceCategory, id: number) =>
    apiFetch<void>(`${base(category)}/${id}/publish`, { method: 'POST' }),

  /** Replace the resources of one category attached to a diagnosis. */
  setForDiagnosis: (diagnosisId: number, category: ResourceCategoryType, input: DiagnosisResourceIdsInput) =>
    apiFetch<void>(`/admin/diagnoses/${diagnosisId}/${RESOURCE_CATEGORIES[category].segment}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  // ── Diagnosis Categories CRUD ─────────────────────────────────────
  listCategories: (q?: string) =>
    apiFetch<DiagnosisCategoryDto[]>(
      `/admin/diagnosis-categories${q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`,
    ),

  createCategory: (input: CreateDiagnosisCategoryInput) =>
    apiFetch<DiagnosisCategoryDto>('/admin/diagnosis-categories', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateCategory: (id: number, input: UpdateDiagnosisCategoryInput) =>
    apiFetch<DiagnosisCategoryDto>(`/admin/diagnosis-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  archiveCategory: (id: number) =>
    apiFetch<void>(`/admin/diagnosis-categories/${id}/archive`, { method: 'POST' }),
};
