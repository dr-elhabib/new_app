import { Injectable } from '@nestjs/common';
import {
  type AdminOrientationOptionView,
  AppError,
  ErrorCode,
  type OrientationOptionUpsertInput,
  type StreamProfileUpsertInput,
  type StreamProfileView,
} from '@oriachad/shared';
import type { Executor } from '../db/client';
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

  /** Adds an option to the national catalogue (spec §6); 409 when it repeats another one. */
  createOption(input: OrientationOptionUpsertInput): Promise<AdminOrientationOptionView> {
    return this.uow.execute(async (tx) => {
      await this.assertValidOption(tx, input, null);
      const id = await this.repo.insertOption(tx, input);
      return this.optionView(tx, id);
    });
  }

  /**
   * Edits an option. While wishes or overrides point to it, only its name and order may change:
   * moving it to another level, stream or type would silently change what students wished for.
   */
  updateOption(optionId: number, input: OrientationOptionUpsertInput): Promise<AdminOrientationOptionView> {
    return this.uow.execute(async (tx) => {
      const current = await this.repo.findOptionById(tx, optionId);
      if (!current) throw new AppError(ErrorCode.NOT_FOUND, { field: 'optionId' });
      const meaningChanged =
        current.levelCode !== input.levelCode ||
        current.sourceStreamCode !== input.sourceStreamCode ||
        current.type !== input.type ||
        current.targetStreamId !== input.targetStreamId ||
        current.targetSpecialtyId !== input.targetSpecialtyId;
      if (meaningChanged && (await this.repo.isOptionInUse(tx, optionId))) {
        throw new AppError(ErrorCode.CONFLICT, { field: 'optionId' });
      }
      await this.assertValidOption(tx, input, optionId);
      await this.repo.updateOption(tx, optionId, input);
      if (current.type === 'STREAM' && input.type !== 'STREAM') await this.repo.deleteProfile(tx, optionId);
      return this.optionView(tx, optionId);
    });
  }

  /** Removes an option nobody wished for or overrode to (409 otherwise); its profile goes with it. */
  deleteOption(optionId: number): Promise<void> {
    return this.uow.execute(async (tx) => {
      const current = await this.repo.findOptionById(tx, optionId);
      if (!current) throw new AppError(ErrorCode.NOT_FOUND, { field: 'optionId' });
      if (await this.repo.isOptionInUse(tx, optionId)) throw new AppError(ErrorCode.CONFLICT, { field: 'optionId' });
      await this.repo.deleteOption(tx, optionId);
    });
  }

  /** Source stream and targets must exist; a stream with specialties is wished for through one of them. */
  private async assertValidOption(tx: Executor, input: OrientationOptionUpsertInput, excludeId: number | null): Promise<void> {
    if (input.sourceStreamCode !== null && (await this.repo.streamIdByCode(tx, input.sourceStreamCode)) === null) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'sourceStreamCode' });
    }
    if (input.type === 'STREAM' && input.targetStreamId !== null) {
      if (!(await this.repo.streamExists(tx, input.targetStreamId))) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'targetStreamId' });
      }
      if (input.targetSpecialtyId !== null) {
        const specialty = await this.repo.findSpecialty(tx, input.targetSpecialtyId);
        if (!specialty || specialty.retired || specialty.streamId !== input.targetStreamId) {
          throw new AppError(ErrorCode.VALIDATION, { field: 'targetSpecialtyId' });
        }
      } else if (await this.repo.streamHasActiveSpecialties(tx, input.targetStreamId)) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'targetSpecialtyId' });
      }
    }
    if (await this.repo.findDuplicate(tx, input, excludeId)) {
      throw new AppError(ErrorCode.CONFLICT, { field: 'nameAr' });
    }
  }

  private async optionView(tx: Executor, optionId: number): Promise<AdminOrientationOptionView> {
    const view = await this.repo.findOptionView(tx, optionId);
    if (!view) throw new AppError(ErrorCode.NOT_FOUND, { field: 'optionId' });
    return view;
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
          threshold: s.threshold ?? null,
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
          threshold: s.threshold,
        })),
        updatedAt: new Date(),
      });
    });
  }
}
