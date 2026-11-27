import type {
  AccountProfileUpdateInput,
  AccountStatusView,
  ChangePasswordInput,
  LoginInput,
  PublicUser,
  SessionInfo,
  SignupInput,
} from '@oriachad/shared';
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

  /** Update the signed-in user's personal profile (name and phone). */
  updateAccount: (input: AccountProfileUpdateInput) =>
    apiFetch<PublicUser>('/auth/me', { method: 'PATCH', body: JSON.stringify(input) }),

  /** Change the signed-in user's password. */
  changePassword: (input: ChangePasswordInput) =>
    apiFetch<void>('/auth/change-password', { method: 'POST', body: JSON.stringify(input) }),
};
