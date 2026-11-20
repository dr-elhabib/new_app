import {
  type AccountStatus,
  type PublicUser,
  type SchoolType,
  type UserRole,
} from '@oriachad/shared';
import argon2 from 'argon2';
import { eq } from 'drizzle-orm';
import type supertest from 'supertest';
import { toPublicUser } from '../../src/auth/auth.service';
import type { Database } from '../../src/db/client';
import { establishments, schoolYears, users } from '../../src/db/schema/index';
import { SchoolYearService } from '../../src/access/school-year.service';
import type { TestApp } from './app';

let counter = 0;

export interface UserOverrides {
  role: UserRole;
  status: AccountStatus;
  schoolType: SchoolType | null;
  email: string;
  password: string;
  establishmentId: number | null;
  canEditPastYears?: boolean;
}

/** Insert a user directly (no sign-up flow). Defaults: an ACTIVE secondary-school adviser. */
export async function createUser(
  db: Database,
  overrides: Partial<UserOverrides> = {},
): Promise<{ user: PublicUser; password: string }> {
  counter += 1;
  const password = overrides.password ?? 'Passw0rd-test';

  let defaultSchoolType: SchoolType | null = 'SECONDARY';
  if (overrides.establishmentId) {
    const [est] = await db
      .select({ schoolType: establishments.schoolType })
      .from(establishments)
      .where(eq(establishments.id, overrides.establishmentId))
      .limit(1);
    if (est) {
      defaultSchoolType = est.schoolType;
    }
  }

  const [row] = await db
    .insert(users)
    .values({
      fullName: `مستشار ${counter}`,
      email: overrides.email ?? `user${counter}-${Date.now()}@test.local`,
      phone: '0551234567',
      passwordHash: await argon2.hash(password),
      role: overrides.role ?? 'ADVISER',
      status: overrides.status ?? 'ACTIVE',
      schoolType: overrides.schoolType !== undefined ? overrides.schoolType : defaultSchoolType,
      establishmentId: overrides.establishmentId ?? null,
      canEditPastYears: overrides.canEditPastYears ?? false,
    })
    .returning();
  if (!row) throw new Error('user insert failed');
  return { user: toPublicUser(row), password };
}

export async function setStatus(
  db: Database,
  userId: number,
  status: AccountStatus,
): Promise<void> {
  await db.update(users).set({ status }).where(eq(users.id, userId));
}

export async function createEstablishment(
  db: Database,
  name = 'ثانوية الاختبار',
  schoolType: SchoolType = 'SECONDARY',
): Promise<number> {
  const [row] = await db
    .insert(establishments)
    .values({ name, schoolType, wilaya: 'Oran', commune: 'Oran' })
    .returning();
  if (!row) throw new Error('establishment insert failed');
  return row.id;
}

/** A published year that is current today, plus last year (read-only). */
export async function createCurrentYear(
  t: TestApp,
): Promise<{ currentId: number; pastId: number }> {
  const db = t.db;
  const y = new Date().getUTCFullYear();
  const [past] = await db
    .insert(schoolYears)
    .values({
      label: `${y - 2}/${y - 1}`,
      startsOn: `${y - 2}-09-01`,
      endsOn: `${y - 1}-07-05`,
      order: 1,
      published: true,
    })
    .returning();
  const [current] = await db
    .insert(schoolYears)
    .values({
      label: `${y - 1}/${y}`,
      startsOn: `${y - 1}-09-01`,
      endsOn: `${y}-07-05`,
      order: 2,
      published: true,
    })
    .returning();
  if (!past || !current) throw new Error('year insert failed');
  t.app.get(SchoolYearService).invalidate();
  return { currentId: current.id, pastId: past.id };
}

/** A supertest agent signed in as the given user. Sends the CSRF header on every request. */
export async function loginAgent(
  t: TestApp,
  email: string,
  password: string,
): Promise<supertest.Agent> {
  const agent = t.http().set('x-oriachad', '1');
  const res = await agent.post('/api/auth/login').send({ email, password });
  if (res.status !== 200)
    throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}
