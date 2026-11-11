import type { AccountStatus, SchoolType, UserRole } from './domain/enums';

/** The authenticated principal attached to every request (1.7). */
export interface AuthPrincipal {
  userId: number;
  role: UserRole;
  /** Null for an admin; set for an adviser — the owner scope of all their data. */
  adviserId: number | null;
  schoolType: SchoolType | null;
  status: AccountStatus;
  /** The selected school year the request operates on. */
  yearId: number | null;
}

/** Public shape of a user (never includes the password hash). */
export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  schoolType: SchoolType | null;
  establishmentId: number | null;
}
