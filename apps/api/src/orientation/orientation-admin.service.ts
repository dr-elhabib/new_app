import { Injectable } from '@nestjs/common';
import {
  type AdminOrientationOptionView,
  AppError,
  ErrorCode,
  type StreamProfileUpsertInput,
  type StreamProfileView,
} from '@oriachad/shared';
import { UnitOfWork } from '../db/unit-of-work';
import { OrientationAdminRepository } from './orientation-admin.repository';

@Injectable()
export class OrientationAdminService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: OrientationAdminRepository,
  ) {}

  listOptions(): Promise<AdminOrientationOptionView[]> {
    return this.repo.listOptionsWithProfiles(this.uow.db);
  }

  async upsertProfile(optionId: number, input: StreamProfileUpsertInput): Promise<StreamProfileView> {
    return this.uow.execute(async (tx) => {
      const option = await this.repo.findOptionById(tx, optionId);
      if (!option) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'optionId' });
      }
      if (option.type !== 'STREAM') {
        throw new AppError(ErrorCode.VALIDATION, { field: 'optionId' });
      }

      const codes = input.subjects.map((s) => s.subjectCode);
      const existingCodes = await this.repo.findExistingSubjectCodes(tx, codes);
      if (existingCodes.size !== codes.length) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'subjects' });
      }

      return this.repo.upsertProfileAndSubjects(tx, {
        optionId,
        defaultThreshold: input.defaultThreshold,
        subjects: input.subjects.map((s) => ({
          subjectCode: s.subjectCode,
          coefficient: s.coefficient,
        })),
        updatedAt: new Date(),
      });
    });
  }

  async copyProfileFrom(optionId: number, sourceOptionId: number): Promise<StreamProfileView> {
    if (optionId === sourceOptionId) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'sourceOptionId' });
    }

    return this.uow.execute(async (tx) => {
      const [target, source] = await Promise.all([
        this.repo.findOptionById(tx, optionId),
        this.repo.findOptionById(tx, sourceOptionId),
      ]);

      if (!target) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'optionId' });
      }
      if (!source) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'sourceOptionId' });
      }
      if (target.type !== 'STREAM') {
        throw new AppError(ErrorCode.VALIDATION, { field: 'optionId' });
      }
      if (source.type !== 'STREAM') {
        throw new AppError(ErrorCode.VALIDATION, { field: 'sourceOptionId' });
      }

      const isSiblingSpecialty =
        target.targetSpecialtyId !== null &&
        source.targetSpecialtyId !== null &&
        target.targetStreamId !== null &&
        target.targetStreamId === source.targetStreamId;

      if (!isSiblingSpecialty) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'sourceOptionId' });
      }

      const sourceProfile = await this.repo.findProfileByOptionId(tx, sourceOptionId);
      if (!sourceProfile || sourceProfile.subjects.length === 0) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'sourceOptionId' });
      }

      const existingTargetProfile = await this.repo.findProfileByOptionId(tx, optionId);

      return this.repo.upsertProfileAndSubjects(tx, {
        optionId,
        defaultThreshold: existingTargetProfile
          ? existingTargetProfile.defaultThreshold
          : sourceProfile.defaultThreshold,
        subjects: sourceProfile.subjects.map((s) => ({
          subjectCode: s.subjectCode,
          coefficient: s.coefficient,
        })),
        updatedAt: new Date(),
      });
    });
  }
}
