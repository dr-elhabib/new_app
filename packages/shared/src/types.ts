import type { AccountStatus, RunStatus, SchoolType, Term, UserRole } from './domain/enums';
import type { SubscriptionView } from './schemas/subscriptions';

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

/** What the web app learns about the signed-in user (GET /auth/me, POST /auth/login). */
export interface SessionInfo {
  user: PublicUser;
  /** The school year that is current today, or null when none is published yet. */
  currentYearId: number | null;
  /** Current subscription status for advisers; null for admins. */
  subscription?: SubscriptionView | null;
}

/** Metadata of a stored upload (the bytes are fetched from GET /files/:id). */
export interface StoredFile {
  id: number;
  kind: string;
  mime: string;
  sizeBytes: number;
  sha256: string;
  originalName: string;
  createdAt: string;
}

/** In-app notification received by a user. */
export interface StoredNotification {
  id: number;
  kind: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface RunWarning {
  code: string;
  ref?: string;
  params?: Record<string, string | number>;
}

export interface StoredRun {
  id: number;
  adviserId: number;
  schoolYearId: number;
  analysisCode: string;
  term: Term | null;
  status: RunStatus;
  progress: number;
  inputs: unknown;
  warnings: RunWarning[];
  results: unknown | null;
  error: string | null;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export type RunSummary = Omit<StoredRun, 'results'>;
