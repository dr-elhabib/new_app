import { z } from 'zod';
import { AccountStatus, SchoolType, UserRole } from '../domain/enums';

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

export interface MemberEstablishmentView {
  id: number;
  name: string;
  wilaya: string;
  commune: string;
  ministryCode: string | null;
  schoolType: SchoolType;
}

export interface MemberSubscriptionView {
  id: number;
  plan: string;
  startsOn: string;
  endsOn: string;
}

export interface MemberDetailView extends MemberRow {
  role: UserRole;
  emailVerifiedAt: string | null;
  rejectionReason: string | null;
  updatedAt: string;
  establishment: MemberEstablishmentView | null;
  subscription: MemberSubscriptionView | null;
}

export const membersFilterSchema = z.object({
  status: z.union([z.nativeEnum(AccountStatus), z.literal('ALL')]).optional(),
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

export const auditLogFilterSchema = z.object({
  action: z.string().optional(),
  targetType: z.string().optional(),
  actorUserId: z.coerce.number().int().positive().optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(25),
});
export type AuditLogFilterInput = z.infer<typeof auditLogFilterSchema>;
export type AuditLogFilterRequest = z.input<typeof auditLogFilterSchema>;

export interface AuditLogEntryView {
  id: number;
  actorUserId: number | null;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: string | null;
  at: string;
}

export interface AuditLogListResponse {
  items: AuditLogEntryView[];
  total: number;
}
