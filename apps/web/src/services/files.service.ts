import type { FileKind, StoredFile } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const filesService = {
  /** Upload one file of the given kind; returns its stored metadata (use `.id` to reference it). */
  upload: (file: File | Blob, kind: FileKind): Promise<StoredFile> => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<StoredFile>(`/files?kind=${kind}`, { method: 'POST', body: form });
  },
};
