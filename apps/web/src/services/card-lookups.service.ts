import type {
  AudienceDto,
  CreateAudienceInput,
  CreateGeneralObjectiveInput,
  CreateHumanToolInput,
  CreateOfficialTextInput,
  CreateSubObjectiveInput,
  CreateTcCategoryInput,
  GeneralObjectiveDto,
  HumanToolDto,
  OfficialTextCategoryDto,
  OfficialTextDto,
  SubObjectiveDto,
  TcCategoryDto,
  UpdateAudienceInput,
  UpdateGeneralObjectiveInput,
  UpdateHumanToolInput,
  UpdateOfficialTextInput,
  UpdateSubObjectiveInput,
  UpdateTcCategoryInput,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/**
 * The lookup tables technical cards reference, keyed by their URL segment under `/admin/`.
 * Adding a lookup is one entry here (clean-code-frontend §7 "O").
 */
export interface CardLookupTypes {
  'tc-categories': { row: TcCategoryDto; create: CreateTcCategoryInput; update: UpdateTcCategoryInput };
  audiences: { row: AudienceDto; create: CreateAudienceInput; update: UpdateAudienceInput };
  'general-objectives': {
    row: GeneralObjectiveDto;
    create: CreateGeneralObjectiveInput;
    update: UpdateGeneralObjectiveInput;
  };
  'human-tools': { row: HumanToolDto; create: CreateHumanToolInput; update: UpdateHumanToolInput };
  'official-texts': {
    row: OfficialTextDto;
    create: CreateOfficialTextInput;
    update: UpdateOfficialTextInput;
  };
}

export type CardLookupKind = keyof CardLookupTypes;

export const cardLookupsService = {
  list: <K extends CardLookupKind>(kind: K, q?: string) =>
    apiFetch<CardLookupTypes[K]['row'][]>(
      `/admin/${kind}${q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`,
    ),

  create: <K extends CardLookupKind>(kind: K, input: CardLookupTypes[K]['create']) =>
    apiFetch<CardLookupTypes[K]['row']>(`/admin/${kind}`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  update: <K extends CardLookupKind>(kind: K, id: number, input: CardLookupTypes[K]['update']) =>
    apiFetch<CardLookupTypes[K]['row']>(`/admin/${kind}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  archive: (kind: CardLookupKind | 'sub-objectives', id: number) =>
    apiFetch<void>(`/admin/${kind}/${id}/archive`, { method: 'POST' }),

  officialTextCategories: () =>
    apiFetch<OfficialTextCategoryDto[]>('/admin/official-text-categories'),

  createSubObjective: (objectiveId: number, input: CreateSubObjectiveInput) =>
    apiFetch<SubObjectiveDto>(`/admin/general-objectives/${objectiveId}/sub-objectives`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateSubObjective: (id: number, input: UpdateSubObjectiveInput) =>
    apiFetch<SubObjectiveDto>(`/admin/sub-objectives/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
};
