import { Inject, Injectable } from '@nestjs/common';
import { type StaffMemberView, StaffRole } from '@oriachad/shared';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  adviserSpecialties,
  establishments,
  files,
  schoolProfiles,
  schoolYears,
  specialties,
  staffMembers,
  users,
} from '../db/schema/index';

@Injectable()
export class ProfileRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findUserEstablishment(executor: Executor = this.db, adviserId: number) {
    const [user] = await executor
      .select({ establishmentId: users.establishmentId, schoolType: users.schoolType })
      .from(users)
      .where(eq(users.id, adviserId))
      .limit(1);
    if (!user) return null;

    let establishmentName = '';
    let wilaya = '';
    if (user.establishmentId) {
      const [est] = await executor
        .select({ name: establishments.name, wilaya: establishments.wilaya })
        .from(establishments)
        .where(eq(establishments.id, user.establishmentId))
        .limit(1);
      if (est) {
        establishmentName = est.name;
        wilaya = est.wilaya;
      }
    }
    return { schoolType: user.schoolType, establishmentName, wilaya };
  }

  async findAdviserName(executor: Executor = this.db, adviserId: number): Promise<string | undefined> {
    const [user] = await executor
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, adviserId))
      .limit(1);
    return user?.fullName ?? undefined;
  }

  async findSchoolProfile(executor: Executor = this.db, adviserId: number) {
    const [profile] = await executor
      .select()
      .from(schoolProfiles)
      .where(eq(schoolProfiles.adviserId, adviserId))
      .limit(1);
    return profile ?? null;
  }

  async findOwnedImageFile(executor: Executor = this.db, fileId: number, adviserId: number) {
    const [file] = await executor
      .select({ id: files.id, kind: files.kind })
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.ownerUserId, adviserId)))
      .limit(1);
    return file ?? null;
  }

  async upsertSchoolProfile(
    executor: Executor = this.db,
    adviserId: number,
    values: Omit<typeof schoolProfiles.$inferInsert, 'adviserId'>,
  ): Promise<void> {
    const existing = await this.findSchoolProfile(executor, adviserId);
    if (existing) {
      await executor
        .update(schoolProfiles)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(schoolProfiles.id, existing.id));
    } else {
      await executor.insert(schoolProfiles).values({ adviserId, ...values });
    }
  }

  async findYearLabel(executor: Executor = this.db, yearId: number): Promise<string> {
    const [year] = await executor
      .select({ label: schoolYears.label })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId))
      .limit(1);
    return year?.label ?? '';
  }

  async findDirectorName(
    executor: Executor = this.db,
    adviserId: number,
    yearId: number,
  ): Promise<string | undefined> {
    const [director] = await executor
      .select({ fullName: staffMembers.fullName })
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.adviserId, adviserId),
          eq(staffMembers.schoolYearId, yearId),
          eq(staffMembers.role, 'DIRECTOR'),
          isNull(staffMembers.archivedAt),
        ),
      )
      .limit(1);
    return director?.fullName;
  }

  async listStaffViews(
    executor: Executor = this.db,
    adviserId: number,
    yearId: number,
  ): Promise<StaffMemberView[]> {
    const rows = await executor
      .select()
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.adviserId, adviserId),
          eq(staffMembers.schoolYearId, yearId),
          isNull(staffMembers.archivedAt),
        ),
      )
      .orderBy(staffMembers.id);

    return rows.map((r) => ({
      id: r.id,
      adviserId: r.adviserId,
      schoolYearId: r.schoolYearId,
      role: r.role as StaffRole,
      fullName: r.fullName,
      phone: r.phone ?? null,
      email: r.email ?? null,
      archivedAt: r.archivedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async insertStaff(executor: Executor = this.db, values: typeof staffMembers.$inferInsert) {
    const [row] = await executor.insert(staffMembers).values(values).returning();
    return row ?? null;
  }

  async insertStaffBatch(
    executor: Executor,
    values: Array<typeof staffMembers.$inferInsert>,
  ): Promise<void> {
    if (values.length === 0) return;
    await executor.insert(staffMembers).values(values);
  }

  async findOwnedStaffId(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<number | null> {
    const [row] = await executor
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.id, id),
          eq(staffMembers.adviserId, scope.adviserId),
          eq(staffMembers.schoolYearId, scope.yearId),
        ),
      )
      .limit(1);
    return row?.id ?? null;
  }

  async updateStaff(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof staffMembers.$inferInsert>,
  ): Promise<void> {
    await executor.update(staffMembers).set(values).where(eq(staffMembers.id, id));
  }

  /** Specialty ids the adviser's establishment offers, in catalogue order. */
  async listOfferedSpecialtyIds(executor: Executor, adviserId: number): Promise<number[]> {
    const rows = await executor
      .select({ id: adviserSpecialties.specialtyId })
      .from(adviserSpecialties)
      .innerJoin(specialties, eq(specialties.id, adviserSpecialties.specialtyId))
      .where(eq(adviserSpecialties.adviserId, adviserId))
      .orderBy(asc(specialties.orderIndex), asc(specialties.id));
    return rows.map((r) => r.id);
  }

  /** The subset of `ids` that exist in the catalogue and are not retired. */
  async findActiveSpecialtyIds(executor: Executor, ids: number[]): Promise<number[]> {
    if (ids.length === 0) return [];
    const rows = await executor
      .select({ id: specialties.id })
      .from(specialties)
      .where(and(inArray(specialties.id, ids), isNull(specialties.retiredAt)));
    return rows.map((r) => r.id);
  }

  /** Replace the adviser's offer with exactly `specialtyIds`. Runs inside the caller's Unit of Work. */
  async replaceOfferedSpecialties(
    executor: Executor,
    adviserId: number,
    specialtyIds: number[],
  ): Promise<void> {
    await executor.delete(adviserSpecialties).where(eq(adviserSpecialties.adviserId, adviserId));
    if (specialtyIds.length === 0) return;
    await executor
      .insert(adviserSpecialties)
      .values(specialtyIds.map((specialtyId) => ({ adviserId, specialtyId })));
  }
}
