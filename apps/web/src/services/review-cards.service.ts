import type {
  AvailabilityPresetView,
  BatchGenerationResultView,
  CreateAvailabilityPresetInput,
  GenerateBatchReviewCardsInput,
  GenerateReviewCardInput,
  ReviewCardImpactView,
  ReviewCardReadinessView,
  ReviewCardSettings,
  ReviewCardStatus,
  ReviewCardSummaryView,
  ReviewCardView,
  Term,
  UpdateReviewCardSettingsInput,
  UpdateReviewCardSlotsInput,
} from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

export const reviewCardsService = {
  getReadiness(targetTerm: Term, referenceTerm?: Term): Promise<ReviewCardReadinessView> {
    const qs = new URLSearchParams({ targetTerm });
    if (referenceTerm) qs.set('referenceTerm', referenceTerm);
    return apiFetch<ReviewCardReadinessView>(`/review-cards/readiness?${qs.toString()}`);
  },

  getSettings(): Promise<ReviewCardSettings> {
    return apiFetch<ReviewCardSettings>('/review-cards/settings');
  },

  updateSettings(input: UpdateReviewCardSettingsInput): Promise<ReviewCardSettings> {
    return apiFetch<ReviewCardSettings>('/review-cards/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  listPresets(): Promise<AvailabilityPresetView[]> {
    return apiFetch<AvailabilityPresetView[]>('/review-cards/presets');
  },

  createPreset(input: CreateAvailabilityPresetInput): Promise<AvailabilityPresetView> {
    return apiFetch<AvailabilityPresetView>('/review-cards/presets', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  deletePreset(id: number): Promise<{ deleted: true }> {
    return apiFetch<{ deleted: true }>(`/review-cards/presets/${id}`, {
      method: 'DELETE',
    });
  },

  listCards(filter?: {
    targetTerm?: Term;
    classId?: number;
    batchId?: number;
  }): Promise<ReviewCardSummaryView[]> {
    const qs = new URLSearchParams();
    if (filter?.targetTerm) qs.set('targetTerm', filter.targetTerm);
    if (filter?.classId !== undefined) qs.set('classId', String(filter.classId));
    if (filter?.batchId !== undefined) qs.set('batchId', String(filter.batchId));
    const q = qs.toString();
    return apiFetch<ReviewCardSummaryView[]>(`/review-cards${q ? `?${q}` : ''}`);
  },

  getCard(id: number): Promise<ReviewCardView> {
    return apiFetch<ReviewCardView>(`/review-cards/${id}`);
  },

  generateSingle(input: GenerateReviewCardInput): Promise<ReviewCardView> {
    return apiFetch<ReviewCardView>('/review-cards/generate', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  generateBatch(input: GenerateBatchReviewCardsInput): Promise<BatchGenerationResultView> {
    return apiFetch<BatchGenerationResultView>('/review-cards/generate-batch', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateSlots(id: number, input: UpdateReviewCardSlotsInput): Promise<ReviewCardView> {
    return apiFetch<ReviewCardView>(`/review-cards/${id}/slots`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  updateStatus(id: number, status: ReviewCardStatus): Promise<ReviewCardView> {
    return apiFetch<ReviewCardView>(`/review-cards/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  getImpact(targetTerm: Term): Promise<ReviewCardImpactView> {
    return apiFetch<ReviewCardImpactView>(`/review-cards/impact?targetTerm=${targetTerm}`);
  },

  approveAll(targetTerm: Term): Promise<{ updatedCount: number }> {
    return apiFetch<{ updatedCount: number }>('/review-cards/approve-all', {
      method: 'POST',
      body: JSON.stringify({ targetTerm }),
    });
  },

  downloadCardPdf(id: number): Promise<Blob> {
    return apiFetchBlob(`/review-cards/${id}/pdf`);
  },

  downloadTermPdf(targetTerm: Term): Promise<Blob> {
    return apiFetchBlob(`/review-cards/print-term/pdf?targetTerm=${targetTerm}`);
  },

  downloadBatchPdf(batchId: number): Promise<Blob> {
    return apiFetchBlob(`/review-cards/batches/${batchId}/pdf`);
  },
};
