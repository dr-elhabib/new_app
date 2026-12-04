import { Injectable } from '@nestjs/common';
import {
  type AdviserSpecialtiesInput,
  type AdviserSpecialtiesSaveResult,
  type AdviserSpecialtiesView,
  AppError,
  ErrorCode,
  type PrintHeader,
  type ProfileInput,
  type ProfileView,
  SchoolRegime,
  SchoolType,
  type StaffInput,
  type StaffMemberView,
} from '@oriachad/shared';
import { SchoolYearService } from '../access/school-year.service';
import type { OwnerScope } from '../access/scope';
import { UnitOfWork } from '../db/unit-of-work';
import { ClassSpecialtyService } from '../students/class-specialty.service';
import { ProfileRepository } from './profile.repository';

@Injectable()
export class ProfileService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: ProfileRepository,
    private readonly yearService: SchoolYearService,
    private readonly classSpecialty: ClassSpecialtyService,
  ) {}

  async getSpecialties(scope: OwnerScope): Promise<AdviserSpecialtiesView> {
    return {
      offered: await this.repo.listOfferedSpecialtyIds(this.repo.executor, scope.adviserId),
    };
  }

  /**
   * Replace the adviser's offered specialties, then give every current-year class that has no
   * specialty the single offered one of its stream (and promote pending ones now offered).
   * Classes that already have a specialty keep it, even when it is no longer offered.
   */
  async saveSpecialties(
    schoolType: SchoolType | null,
    scope: OwnerScope,
    input: AdviserSpecialtiesInput,
  ): Promise<AdviserSpecialtiesSaveResult> {
    if (schoolType !== SchoolType.SECONDARY) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'schoolType' });
    }

    return this.uow.execute(async (tx) => {
      const active = await this.repo.findActiveSpecialtyIds(tx, input.specialtyIds);
      if (active.length !== input.specialtyIds.length) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'specialtyIds' });
      }
      await this.repo.replaceOfferedSpecialties(tx, scope.adviserId, input.specialtyIds);
      const filledClasses = await this.classSpecialty.fillFromOffer(tx, scope);
      const offered = await this.repo.listOfferedSpecialtyIds(tx, scope.adviserId);
      return { offered, filledClasses };
    });
  }

  async getProfile(adviserId: number): Promise<ProfileView> {
    const [userInfo, profile] = await Promise.all([
      this.repo.findUserEstablishment(this.repo.executor, adviserId),
      this.repo.findSchoolProfile(this.repo.executor, adviserId),
    ]);

    return {
      id: profile?.id,
      establishmentName: userInfo?.establishmentName ?? '',
      wilaya: userInfo?.wilaya ?? '',
      schoolType: userInfo?.schoolType ?? null,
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
      const logo = await this.repo.findOwnedImageFile(this.repo.executor, input.logoFileId, adviserId);
      if (!logo || logo.kind !== 'IMAGE') throw new AppError(ErrorCode.NOT_FOUND);
    }

    if (input.stampFileId) {
      const stamp = await this.repo.findOwnedImageFile(
        this.repo.executor,
        input.stampFileId,
        adviserId,
      );
      if (!stamp || stamp.kind !== 'IMAGE') throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.repo.upsertSchoolProfile(this.repo.executor, adviserId, {
      regime: input.regime,
      phone: input.phone ?? null,
      email: input.email ?? null,
      address: input.address ?? null,
      logoFileId: input.logoFileId ?? null,
      stampFileId: input.stampFileId ?? null,
    });
  }

  async getPrintHeader(adviserId: number, yearId?: number | null): Promise<PrintHeader> {
    const profile = await this.getProfile(adviserId);
    let directorName: string | undefined;
    let schoolYearLabel = '';

    const effectiveYearId = yearId ?? (await this.yearService.currentYearId());
    if (effectiveYearId) {
      [schoolYearLabel, directorName] = await Promise.all([
        this.repo.findYearLabel(this.repo.executor, effectiveYearId),
        this.repo.findDirectorName(this.repo.executor, adviserId, effectiveYearId),
      ]);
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

  /** The id of the adviser's establishment logo (an IMAGE file they own), if they set one. */
  async getLogoFileId(adviserId: number): Promise<number | null> {
    const profile = await this.repo.findSchoolProfile(this.repo.executor, adviserId);
    return profile?.logoFileId ?? null;
  }

  getAdviserName(adviserId: number): Promise<string | undefined> {
    return this.repo.findAdviserName(this.repo.executor, adviserId);
  }

  listStaff(scope: OwnerScope): Promise<StaffMemberView[]> {
    return this.repo.listStaffViews(this.repo.executor, scope.adviserId, scope.yearId);
  }

  async createStaff(scope: OwnerScope, input: StaffInput): Promise<{ id: number }> {
    const row = await this.repo.insertStaff(this.repo.executor, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      role: input.role,
      fullName: input.fullName,
      phone: input.phone ?? null,
      email: input.email ?? null,
    });
    if (!row) throw new AppError(ErrorCode.UNKNOWN);
    return { id: row.id };
  }

  async updateStaff(scope: OwnerScope, id: number, input: Partial<StaffInput>): Promise<void> {
    const existingId = await this.repo.findOwnedStaffId(this.repo.executor, scope, id);
    if (!existingId) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.updateStaff(this.repo.executor, id, {
      ...(input.role ? { role: input.role } : {}),
      ...(input.fullName ? { fullName: input.fullName } : {}),
      ...(input.phone !== undefined ? { phone: input.phone ?? null } : {}),
      ...(input.email !== undefined ? { email: input.email ?? null } : {}),
      updatedAt: new Date(),
    });
  }

  async archiveStaff(scope: OwnerScope, id: number): Promise<void> {
    const existingId = await this.repo.findOwnedStaffId(this.repo.executor, scope, id);
    if (!existingId) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.updateStaff(this.repo.executor, id, {
      archivedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async copyFromPrevious(scope: OwnerScope): Promise<{ copied: number }> {
    const currentStaff = await this.repo.listStaffViews(
      this.repo.executor,
      scope.adviserId,
      scope.yearId,
    );
    if (currentStaff.length > 0) {
      throw new AppError(ErrorCode.CONFLICT, {
        message: 'يوجد طاقم مسجل بالفعل في هذه السنة الدراسية',
      });
    }

    const prevYearId = await this.yearService.previousYearId();
    if (!prevYearId) return { copied: 0 };

    const pastStaff = await this.repo.listStaffViews(
      this.repo.executor,
      scope.adviserId,
      prevYearId,
    );
    if (pastStaff.length === 0) return { copied: 0 };

    await this.uow.execute((tx) =>
      this.repo.insertStaffBatch(
        tx,
        pastStaff.map((s) => ({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          role: s.role,
          fullName: s.fullName,
          phone: s.phone,
          email: s.email,
        })),
      ),
    );

    return { copied: pastStaff.length };
  }
}
