import type {
  AudienceDto,
  CreateTechnicalCardRequest,
  DiagnosisView,
  GeneralObjectiveDto,
  HumanToolDto,
  OfficialTextDto,
  TcCategoryDto,
  TechnicalCardDetail,
  TechnicalCardRow,
  UpdateTechnicalCardRequest,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { adminDiagnosesService } from './admin-diagnoses.service';
import { cardLookupsService } from './card-lookups.service';
import { diagnosesService } from './diagnoses.service';

export interface TechnicalCardsListParams {
  origin?: string;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** An adviser's own technical cards (copies and customisations of the reference cards). */
export const technicalCardsService = {
  list: (params: TechnicalCardsListParams = {}) => {
    const sp = new URLSearchParams();
    if (params.origin && params.origin !== 'ALL') sp.set('origin', params.origin);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.sortBy) sp.set('sortBy', params.sortBy);
    if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
    const qs = sp.toString();
    return apiFetch<TechnicalCardRow[]>(`/cards${qs ? `?${qs}` : ''}`);
  },

  getById: (id: number | string) => apiFetch<TechnicalCardDetail>(`/cards/${id}`),

  create: (input: CreateTechnicalCardRequest) =>
    apiFetch<TechnicalCardDetail>('/cards', { method: 'POST', body: JSON.stringify(input) }),

  update: (id: number | string, input: UpdateTechnicalCardRequest) =>
    apiFetch<TechnicalCardDetail>(`/cards/${id}`, { method: 'PUT', body: JSON.stringify(input) }),

  clone: (id: number | string) =>
    apiFetch<TechnicalCardDetail>(`/cards/${id}/clone`, { method: 'POST' }),

  resetToReference: (id: number | string) =>
    apiFetch<void>(`/cards/${id}/reset-to-reference`, { method: 'POST' }),

  archive: (id: number | string) => apiFetch<void>(`/cards/${id}/archive`, { method: 'POST' }),

  // ── Lookups for the card form ─────────────────────────────────────────
  // Each degrades to an empty list: the card stays editable without its pickers.
  getCategories: (): Promise<TcCategoryDto[]> =>
    cardLookupsService.list('tc-categories').catch(() => []),

  getAudiences: (): Promise<AudienceDto[]> => cardLookupsService.list('audiences').catch(() => []),

  getObjectives: (): Promise<GeneralObjectiveDto[]> =>
    cardLookupsService.list('general-objectives').catch(() => []),

  getHumanTools: (): Promise<HumanToolDto[]> =>
    cardLookupsService.list('human-tools').catch(() => []),

  getOfficialTexts: (): Promise<OfficialTextDto[]> =>
    cardLookupsService.list('official-texts').catch(() => []),

  /** The adviser catalogue first; admins (who may lack it) fall back to the admin catalogue. */
  getDiagnoses: (): Promise<DiagnosisView[]> =>
    diagnosesService
      .list()
      .catch(() => adminDiagnosesService.list())
      .catch(() => []),
};
