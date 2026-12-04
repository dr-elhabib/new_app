import { Inject, Injectable } from '@nestjs/common';
import {
  type AdminSpecialtyInput,
  AppError,
  ErrorCode,
  type SpecialtyView,
} from '@oriachad/shared';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { SpecialtiesRepository } from './specialties.repository';

@Injectable()
export class SpecialtiesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly repo: SpecialtiesRepository,
  ) {}

  listActive(): Promise<SpecialtyView[]> {
    return this.repo.list(this.repo.executor, { includeRetired: false });
  }

  listAll(): Promise<SpecialtyView[]> {
    return this.repo.list(this.repo.executor, { includeRetired: true });
  }

  async create(input: AdminSpecialtyInput): Promise<SpecialtyView> {
    return this.db.transaction(async (tx) => {
      const streamId = await this.repo.findStreamIdByCode(tx, input.streamCode);
      if (!streamId) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'streamCode' });
      }

      const existing = await this.repo.findByCode(tx, input.code);
      if (existing) {
        throw new AppError(ErrorCode.CONFLICT, { field: 'code' });
      }

      const id = await this.repo.create(tx, {
        streamId,
        code: input.code,
        nameAr: input.nameAr,
        nameVariants: input.nameVariants,
        orderIndex: input.orderIndex,
      });

      const created = await this.repo.findById(tx, id);
      if (!created) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return created;
    });
  }

  async update(id: number, input: AdminSpecialtyInput): Promise<SpecialtyView> {
    return this.db.transaction(async (tx) => {
      const current = await this.repo.findById(tx, id);
      if (!current) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      const streamId = await this.repo.findStreamIdByCode(tx, input.streamCode);
      if (!streamId) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'streamCode' });
      }

      const existingCode = await this.repo.findByCode(tx, input.code);
      if (existingCode && existingCode.id !== id) {
        throw new AppError(ErrorCode.CONFLICT, { field: 'code' });
      }

      await this.repo.update(tx, id, {
        streamId,
        code: input.code,
        nameAr: input.nameAr,
        nameVariants: input.nameVariants,
        orderIndex: input.orderIndex,
      });

      const updated = await this.repo.findById(tx, id);
      if (!updated) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return updated;
    });
  }

  async retire(id: number): Promise<SpecialtyView> {
    return this.db.transaction(async (tx) => {
      const updated = await this.repo.retire(tx, id, new Date());
      if (!updated) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      const view = await this.repo.findById(tx, id);
      if (!view) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return view;
    });
  }
}
