import type { AccountStatusView, LoginInput, SessionInfo, SignupInput } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const authService = {
  login: (input: LoginInput) =>
    apiFetch<SessionInfo>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),

  signUp: (input: SignupInput) =>
    apiFetch<void>('/auth/sign-up', { method: 'POST', body: JSON.stringify(input) }),

  /** Account status for a signed-up adviser awaiting activation. */
  status: () => apiFetch<AccountStatusView>('/auth/status'),

  /** Attach an uploaded attestation file (see `filesService.upload`) to the account. */
  submitAttestation: (fileId: number) =>
    apiFetch<void>('/auth/attestation', { method: 'PUT', body: JSON.stringify({ fileId }) }),
};
