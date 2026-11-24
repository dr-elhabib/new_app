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

  commit: (kind: ImportKind, input: ImportCommitInput) =>
    apiFetch<ImportCommitResult>(`/imports/${kind}/commit`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
