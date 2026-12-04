import type {
  ImportCheckInput,
  ImportCommitInput,
  ImportCommitResult,
  ImportKind,
  ImportReport,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/**
 * The spreadsheet import pipeline: upload with `filesService.upload(file, FileKind.SPREADSHEET)`,
 * then `check` (dry run, returns issues) and `commit`.
 */
export const importsService = {
  check: (kind: ImportKind, input: ImportCheckInput) =>
    apiFetch<ImportReport>(`/imports/${kind}/check`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Commit a checked file; `notices` lists classes whose specialty is not offered yet. */
  commit: async (kind: ImportKind, input: ImportCommitInput): Promise<ImportCommitResult> => {
    const res = await apiFetch<ImportCommitResult>(`/imports/${kind}/commit`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return { ...res, notices: Array.isArray(res?.notices) ? res.notices : [] };
  },
};
