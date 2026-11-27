import { z } from 'zod';
import { emailSchema, nonEmptyString, phoneSchema } from './common';
import { AccountStatus, SchoolType } from '../domain/enums';

/**
 * Password policy, enforced identically on the web form and the API (1.6).
 * Min 8 chars with at least one letter and one digit.
 */
export const passwordSchema = z
  .string()
  .min(8, { message: 'password_too_short' })
  .regex(/[A-Za-z]/, { message: 'password_needs_letter' })
  .regex(/\d/, { message: 'password_needs_digit' });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(false),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  fullName: nonEmptyString.max(120),
  phone: phoneSchema,
  email: emailSchema,
  password: passwordSchema,
  establishmentId: z.number().int().positive(),
  schoolType: z.nativeEnum(SchoolType),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const emailCodeSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .length(6)
    .regex(/^\d{6}$/),
});
export type EmailCodeInput = z.infer<typeof emailCodeSchema>;

export const passwordResetRequestSchema = z.object({ email: emailSchema });

export const passwordResetSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .length(6)
    .regex(/^\d{6}$/),
  password: passwordSchema,
});
export type PasswordResetInput = z.infer<typeof passwordResetSchema>;

export const accountProfileUpdateSchema = z.object({
  fullName: nonEmptyString.max(120),
  phone: phoneSchema,
});
export type AccountProfileUpdateInput = z.infer<typeof accountProfileUpdateSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export interface AccountStatusView {
  status: AccountStatus;
  rejectionReason: string | null;
  establishmentName: string;
  hasAttestation: boolean;
}
