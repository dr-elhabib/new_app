import { z } from 'zod';

export const SchoolRegime = {
  EXTERNAT: 'EXTERNAT',
  DEMI_PENSION: 'DEMI_PENSION',
  INTERNAT: 'INTERNAT',
} as const;
export type SchoolRegime = (typeof SchoolRegime)[keyof typeof SchoolRegime];

export const StaffRole = {
  DIRECTOR: 'DIRECTOR',
  DEPUTY_DIRECTOR: 'DEPUTY_DIRECTOR',
  SUPERVISOR_GENERAL: 'SUPERVISOR_GENERAL',
  SUPERVISOR: 'SUPERVISOR',
  OTHER: 'OTHER',
} as const;
export type StaffRole = (typeof StaffRole)[keyof typeof StaffRole];

export const profileInputSchema = z.object({
  regime: z.enum(['EXTERNAT', 'DEMI_PENSION', 'INTERNAT']).default('EXTERNAT'),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  address: z.string().max(500).optional().nullable(),
  logoFileId: z.number().int().positive().optional().nullable(),
  stampFileId: z.number().int().positive().optional().nullable(),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

export interface ProfileView {
  id?: number;
  establishmentName: string;
  wilaya: string;
  schoolType: string | null;
  regime: SchoolRegime;
  phone: string | null;
  email: string | null;
  address: string | null;
  logoFileId: number | null;
  stampFileId: number | null;
  logoUrl?: string | null;
  stampUrl?: string | null;
}

export const staffInputSchema = z.object({
  role: z.enum(['DIRECTOR', 'DEPUTY_DIRECTOR', 'SUPERVISOR_GENERAL', 'SUPERVISOR', 'OTHER']),
  fullName: z.string().min(1).max(255),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
});
export type StaffInput = z.infer<typeof staffInputSchema>;

export const staffUpdateSchema = staffInputSchema.partial();
export type StaffUpdateInput = z.infer<typeof staffUpdateSchema>;

export interface StaffMemberView {
  id: number;
  adviserId: number;
  schoolYearId: number;
  role: StaffRole;
  fullName: string;
  phone: string | null;
  email: string | null;
  archivedAt: string | null;
  createdAt: string;
}
