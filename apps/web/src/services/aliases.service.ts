import type { CreateAliasInput } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const aliasesService = {
  /** Teach the import matcher that a raw spreadsheet value means a canonical one. */
  create: (input: CreateAliasInput) =>
    apiFetch<void>('/aliases', { method: 'POST', body: JSON.stringify(input) }),
};
