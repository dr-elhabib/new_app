import { Injectable } from '@nestjs/common';
import {
  AppError,
  buildGroupRequest,
  buildOrganizationMinutes,
  ErrorCode,
  type GroupRequestView,
  type OrganizationMinutesView,
  type OrganizationStation,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { OrganizationRepository } from './organization.repository';

@Injectable()
export class OrganizationDocumentsService {
  constructor(private readonly repo: OrganizationRepository) {}

  async getMinutesData(
    scope: OwnerScope,
    station: OrganizationStation,
  ): Promise<{ minutes: OrganizationMinutesView }> {
    const exec = this.repo.executor;
    const [snapshot, meta] = await Promise.all([
      this.repo.loadSnapshot(exec, scope, station),
      this.repo.findEstablishmentMeta(exec, scope),
    ]);
    if (!snapshot) {
      throw new AppError(ErrorCode.CONFLICT, { message: 'احفظ النتيجة أولا' });
    }
    return {
      minutes: buildOrganizationMinutes(snapshot.payload.result, {
        ...meta,
        station,
        savedAt: snapshot.savedAt.toISOString(),
      }),
    };
  }

  async getGroupRequestData(
    scope: OwnerScope,
    station: OrganizationStation,
  ): Promise<{ request: GroupRequestView }> {
    const exec = this.repo.executor;
    const [snapshot, meta] = await Promise.all([
      this.repo.loadSnapshot(exec, scope, station),
      this.repo.findEstablishmentMeta(exec, scope),
    ]);
    if (!snapshot) {
      throw new AppError(ErrorCode.CONFLICT, { message: 'احفظ النتيجة أولا' });
    }
    const request = buildGroupRequest(snapshot.payload.result, {
      ...meta,
      station,
      savedAt: snapshot.savedAt.toISOString(),
    });
    if (!request) {
      throw new AppError(ErrorCode.NOT_FOUND, { details: { reason: 'NO_SHORTFALL' } });
    }
    return { request };
  }
}
