import type {
  ClassDesiresResponse,
  ClassDesiresUpsertRequest,
  DesireChangeView,
  UnofferedOptionToggleInput,
} from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

/** Student desires (الرغبات) service for 4AM and 1AS classes. */
export const desiresService = {
  getClassDesires: async (classId: number): Promise<ClassDesiresResponse> => {
    const res = await apiFetch<ClassDesiresResponse>(`/orientation/desires?classId=${classId}`);
    return {
      ...res,
      students: Array.isArray(res?.students) ? res.students : [],
      allowedOptions: Array.isArray(res?.allowedOptions) ? res.allowedOptions : [],
      unofferedOptions: Array.isArray(res?.unofferedOptions) ? res.unofferedOptions : [],
      completeness: res?.completeness ?? { filled: 0, total: 0, missingStudents: [] },
    };
  },

  saveClassDesires: (
    classId: number,
    input: ClassDesiresUpsertRequest,
  ): Promise<ClassDesiresResponse> =>
    apiFetch<ClassDesiresResponse>(`/orientation/desires/class/${classId}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  getDesireHistory: async (studentId: number): Promise<DesireChangeView[]> => {
    const res = await apiFetch<DesireChangeView[]>(`/orientation/desires/history/${studentId}`);
    return Array.isArray(res) ? res : [];
  },

  toggleUnofferedOption: (
    input: UnofferedOptionToggleInput,
  ): Promise<{ optionId: number; enabled: boolean }> =>
    apiFetch<{ optionId: number; enabled: boolean }>('/orientation/desires/unoffered-options', {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  downloadTemplate: (classId: number): Promise<Blob> =>
    apiFetchBlob(`/orientation/desires/template/${classId}`),
};
