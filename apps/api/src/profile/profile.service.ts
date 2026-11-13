import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type PrintHeader,
  type ProfileInput,
  type ProfileView,
  SchoolRegime,
  type StaffInput,
  type StaffMemberView,
  StaffRole,
} from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { SchoolYearService } from '../access/school-year.service';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  establishments,
  files,
  schoolProfiles,
  schoolYears,
  staffMembers,
  users,
} from '../db/schema/index';

@Injectable()
export class ProfileService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly yearService: SchoolYearService,
  ) {}

  async getProfile(adviserId: number): Promise<ProfileView> {
    const [user] = await this.db
      .select({
        establishmentId: users.establishmentId,
        schoolType: users.schoolType,
      })
      .from(users)
      .where(eq(users.id, adviserId))
      .limit(1);

    let establishmentName = '';
    let wilaya = '';
    if (user?.establishmentId) {
      const [est] = await this.db
        .select({ name: establishments.name, wilaya: establishments.wilaya })
        .from(establishments)
        .where(eq(establishments.id, user.establishmentId))
        .limit(1);
      if (est) {
        establishmentName = est.name;
        wilaya = est.wilaya;
      }
    }

    const [profile] = await this.db
      .select()
      .from(schoolProfiles)
      .where(eq(schoolProfiles.adviserId, adviserId))
      .limit(1);

    return {
      id: profile?.id,
      establishmentName,
      wilaya,
      schoolType: user?.schoolType ?? null,
      regime: (profile?.regime as SchoolRegime) ?? SchoolRegime.EXTERNAT,
      phone: profile?.phone ?? null,
      email: profile?.email ?? null,
      address: profile?.address ?? null,
      logoFileId: profile?.logoFileId ?? null,
      stampFileId: profile?.stampFileId ?? null,
      logoUrl: profile?.logoFileId ? `/api/files/${profile.logoFileId}` : null,
      stampUrl: profile?.stampFileId ? `/api/files/${profile.stampFileId}` : null,
    };
  }

  async saveProfile(adviserId: number, input: ProfileInput): Promise<void> {
    if (input.logoFileId) {
      const [logo] = await this.db
        .select()
        .from(files)
        .where(and(eq(files.id, input.logoFileId), eq(files.ownerUserId, adviserId)))
        .limit(1);
      if (!logo || logo.kind !== 'IMAGE') {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
    }

    if (input.stampFileId) {
      const [stamp] = await this.db
        .select()
        .from(files)
        .where(and(eq(files.id, input.stampFileId), eq(files.ownerUserId, adviserId)))
        .limit(1);
      if (!stamp || stamp.kind !== 'IMAGE') {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
    }


    const [existing] = await this.db
      .select({ id: schoolProfiles.id })
      .from(schoolProfiles)
      .where(eq(schoolProfiles.adviserId, adviserId))
      .limit(1);

    if (existing) {
      await this.db
        .update(schoolProfiles)
        .set({
          regime: input.regime,
          phone: input.phone ?? null,
          email: input.email ?? null,
          address: input.address ?? null,
          logoFileId: input.logoFileId ?? null,
          stampFileId: input.stampFileId ?? null,
          updatedAt: new Date(),
        })
        .where(eq(schoolProfiles.id, existing.id));
    } else {
      await this.db.insert(schoolProfiles).values({
        adviserId,
        regime: input.regime,
        phone: input.phone ?? null,
        email: input.email ?? null,
        address: input.address ?? null,
        logoFileId: input.logoFileId ?? null,
        stampFileId: input.stampFileId ?? null,
      });
    }
  }

  async getPrintHeader(adviserId: number, yearId?: number | null): Promise<PrintHeader> {
    const profile = await this.getProfile(adviserId);
    let directorName: string | undefined;
    let schoolYearLabel = '';

    const effectiveYearId = yearId ?? (await this.yearService.currentYearId());
    if (effectiveYearId) {
      const [year] = await this.db
        .select({ label: schoolYears.label })
        .from(schoolYears)
        .where(eq(schoolYears.id, effectiveYearId))
        .limit(1);
      if (year) schoolYearLabel = year.label;

      const [director] = await this.db
        .select({ fullName: staffMembers.fullName })
        .from(staffMembers)
        .where(
          and(
            eq(staffMembers.adviserId, adviserId),
            eq(staffMembers.schoolYearId, effectiveYearId),
            eq(staffMembers.role, 'DIRECTOR'),
            isNull(staffMembers.archivedAt),
          ),
        )
        .limit(1);
      if (director) directorName = director.fullName;
    }

    return {
      wilaya: profile.wilaya,
      establishmentName: profile.establishmentName,
      schoolYearLabel,
      documentTitle: '',
      logoUrl: profile.logoUrl ?? undefined,
      stampUrl: profile.stampUrl ?? undefined,
      directorName,
    };
  }

  async listStaff(scope: OwnerScope): Promise<StaffMemberView[]> {
    const rows = await this.db
      .select()
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.adviserId, scope.adviserId),
          eq(staffMembers.schoolYearId, scope.yearId),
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

  async createStaff(scope: OwnerScope, input: StaffInput): Promise<{ id: number }> {
    const [row] = await this.db
      .insert(staffMembers)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        role: input.role,
        fullName: input.fullName,
        phone: input.phone ?? null,
        email: input.email ?? null,
      })
      .returning();

    if (!row) throw new Error('Failed to create staff member');
    return { id: row.id };
  }

  async updateStaff(
    scope: OwnerScope,
    id: number,
    input: Partial<StaffInput>,
  ): Promise<void> {
    const [existing] = await this.db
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

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(staffMembers)
      .set({
        ...(input.role ? { role: input.role } : {}),
        ...(input.fullName ? { fullName: input.fullName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone ?? null } : {}),
        ...(input.email !== undefined ? { email: input.email ?? null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(staffMembers.id, id));
  }

  async archiveStaff(scope: OwnerScope, id: number): Promise<void> {
    const [existing] = await this.db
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

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(staffMembers)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(staffMembers.id, id));
  }

  async copyFromPrevious(scope: OwnerScope): Promise<{ copied: number }> {
    const currentStaff = await this.db
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.adviserId, scope.adviserId),
          eq(staffMembers.schoolYearId, scope.yearId),
          isNull(staffMembers.archivedAt),
        ),
      );

    if (currentStaff.length > 0) {
      throw new AppError(ErrorCode.CONFLICT, {
        message: 'يوجد طاقم مسجل بالفعل في هذه السنة الدراسية',
      });
    }

    const prevYearId = await this.yearService.previousYearId();
    if (!prevYearId) return { copied: 0 };

    const pastStaff = await this.db
      .select()
      .from(staffMembers)
      .where(
        and(
          eq(staffMembers.adviserId, scope.adviserId),
          eq(staffMembers.schoolYearId, prevYearId),
          isNull(staffMembers.archivedAt),
        ),
      );

    if (pastStaff.length === 0) return { copied: 0 };

    for (const s of pastStaff) {
      await this.db.insert(staffMembers).values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        role: s.role,
        fullName: s.fullName,
        phone: s.phone,
        email: s.email,
      });
    }

    return { copied: pastStaff.length };
  }
}
