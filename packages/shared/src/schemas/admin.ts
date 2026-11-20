import { z } from 'zod';
import { AccountStatus, SchoolType } from '../domain/enums';

export interface MemberRow {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  schoolType: SchoolType | null;
  establishmentName: string;
  wilaya: string;
  status: AccountStatus;
  createdAt: string;
  attestationFileId: number | null;
  canEditPastYears: boolean;
}

export const membersFilterSchema = z.object({
  status: z.nativeEnum(AccountStatus).optional().default(AccountStatus.PENDING),
  wilaya: z.string().optional(),
  schoolType: z.nativeEnum(SchoolType).optional(),
  q: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(20),
});
export type MembersFilterInput = z.infer<typeof membersFilterSchema>;

export const activateMembersSchema = z.object({
  userIds: z.array(z.number().int().positive()).min(1).max(100),
});
export type ActivateMembersInput = z.infer<typeof activateMembersSchema>;

export const rejectMemberSchema = z.object({
  reason: z.string().min(3).max(500),
});
export type RejectMemberInput = z.infer<typeof rejectMemberSchema>;

export const setPastYearEditSchema = z.object({
  enabled: z.boolean(),
});
export type SetPastYearEditInput = z.infer<typeof setPastYearEditSchema>;
