import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  type AdviserSupportDto,
  AppError,
  type CreateDiagnosisInput,
  type DiagnosisSupport,
  type DiagnosisView,
  ErrorCode,
  NotificationKind,
  type UpdateDiagnosisInput,
} from '@oriachad/shared';
import {
  DiagnosesRepository,
  type DiagnosisListFilters,
} from '../casework/diagnoses.repository';
import type { Database } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { NotificationsService } from '../notifications/notifications.service';
import { DiagnosisResourcesRepository } from './diagnosis-resources.repository';
import { DiagnosisResourcesService } from './diagnosis-resources.service';

@Injectable()
export class AdminDiagnosesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly diagnosesRepo: DiagnosesRepository,
    private readonly notifications: NotificationsService,
    private readonly resourcesService: DiagnosisResourcesService,
    private readonly resourcesRepo: DiagnosisResourcesRepository,
  ) {}

  async list(filters?: DiagnosisListFilters): Promise<DiagnosisView[]> {
    const rows = await this.diagnosesRepo.listDiagnoses(this.diagnosesRepo.executor, filters);
    const resourceMap = await this.resourcesService.getResourcesForDiagnoses(rows.map((r) => r.id));
    return rows.map((r) => this.diagnosesRepo.toMergedView(r, [], resourceMap.get(r.id)));
  }

  async getById(id: number): Promise<DiagnosisView> {
    const row = await this.diagnosesRepo.findDiagnosisById(this.diagnosesRepo.executor, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);

    const resources = await this.resourcesService.getResourcesForDiagnosis(id);
    return this.diagnosesRepo.toMergedView(row, [], resources);
  }

  async create(input: CreateDiagnosisInput, actorUserId?: number): Promise<DiagnosisView> {
    const created = await this.uow.execute(async (tx) => {
      let categoryId = input.categoryId ?? null;
      let categoryAr = input.categoryAr ?? '';
      if (categoryId !== null) {
        const cat = await this.resourcesRepo.findDiagnosisCategoryById(tx, categoryId);
        if (!cat) throw new AppError(ErrorCode.NOT_FOUND);
        categoryId = cat.id;
        categoryAr = cat.nameAr;
      }

      const row = await this.diagnosesRepo.insertDiagnosis(tx, {
        categoryId,
        categoryAr,
        titleAr: input.titleAr,
        descriptionAr: input.descriptionAr ?? null,
        supports: input.supports ?? [],
        version: 1,
      });

      await this.diagnosesRepo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'DIAGNOSIS_CREATED',
        targetType: 'DIAGNOSIS',
        targetId: String(row.id),
      });

      return row;
    });

    const resources = await this.resourcesService.getResourcesForDiagnosis(created.id);
    return this.diagnosesRepo.toMergedView(created, [], resources);
  }

  async update(
    id: number,
    input: UpdateDiagnosisInput,
    actorUserId?: number,
  ): Promise<DiagnosisView> {
    const updated = await this.uow.execute(async (tx) => {
      const existing = await this.diagnosesRepo.findDiagnosisById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

      let categoryId = existing.categoryId ?? null;
      let categoryAr = input.categoryAr ?? existing.categoryAr;
      if (input.categoryId !== undefined) {
        if (input.categoryId === null) {
          categoryId = null;
        } else {
          const cat = await this.resourcesRepo.findDiagnosisCategoryById(tx, input.categoryId);
          if (!cat) throw new AppError(ErrorCode.NOT_FOUND);
          categoryId = cat.id;
          categoryAr = cat.nameAr;
        }
      }

      const newVersion = existing.version + 1;
      const row = await this.diagnosesRepo.updateDiagnosis(tx, id, {
        categoryId,
        categoryAr,
        titleAr: input.titleAr ?? existing.titleAr,
        descriptionAr:
          input.descriptionAr !== undefined ? input.descriptionAr : existing.descriptionAr,
        supports: input.supports ?? existing.supports,
        version: newVersion,
        updatedAt: new Date(),
      });

      await this.diagnosesRepo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'DIAGNOSIS_UPDATED',
        targetType: 'DIAGNOSIS',
        targetId: String(id),
        meta: JSON.stringify({ version: newVersion }),
      });

      return row!;
    });

    const resources = await this.resourcesService.getResourcesForDiagnosis(id);
    return this.diagnosesRepo.toMergedView(updated, [], resources);
  }

  async archive(id: number, actorUserId?: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      const existing = await this.diagnosesRepo.findDiagnosisById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

      // A diagnosis that analysis rules lead to cannot disappear from under them (2.26).
      const usedBy = await this.diagnosesRepo.findRulesReferencingDiagnosis(tx, id);
      if (usedBy.length > 0) {
        throw new AppError(ErrorCode.DIAGNOSIS_IN_USE, { details: { rules: usedBy } });
      }

      await this.diagnosesRepo.updateDiagnosis(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });

      await this.diagnosesRepo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'DIAGNOSIS_ARCHIVED',
        targetType: 'DIAGNOSIS',
        targetId: String(id),
      });
    });
  }

  async listSuggestions(): Promise<AdviserSupportDto[]> {
    const rows = await this.diagnosesRepo.listPendingSuggestions(this.diagnosesRepo.executor);
    return rows.map((r) => this.diagnosesRepo.toSupportDto(r));
  }

  async acceptSuggestion(
    id: number,
    targetDiagnosisId?: number,
    actorUserId?: number,
  ): Promise<void> {
    const sup = await this.diagnosesRepo.findPendingSuggestionById(
      this.diagnosesRepo.executor,
      id,
    );
    if (!sup) throw new AppError(ErrorCode.NOT_FOUND);

    const diagId = targetDiagnosisId ?? sup.diagnosisId;
    if (!diagId) throw new AppError(ErrorCode.VALIDATION);

    const diag = await this.diagnosesRepo.findDiagnosisById(this.diagnosesRepo.executor, diagId);
    if (!diag) throw new AppError(ErrorCode.NOT_FOUND);

    const newSupport: DiagnosisSupport = {
      key: randomUUID(),
      titleAr: sup.titleAr,
      bodyAr: sup.bodyAr,
    };

    await this.uow.execute(async (tx) => {
      await this.diagnosesRepo.updateDiagnosis(tx, diagId, {
        supports: [...(diag.supports ?? []), newSupport],
        version: diag.version + 1,
        updatedAt: new Date(),
      });

      await this.diagnosesRepo.updateAdviserSupport(tx, id, {
        suggestionStatus: 'ACCEPTED',
        updatedAt: new Date(),
      });

      await this.diagnosesRepo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'DIAGNOSIS_SUPPORT_ACCEPTED',
        targetType: 'DIAGNOSIS_SUPPORT',
        targetId: String(id),
      });

      await this.notifications.notify(
        sup.adviserId,
        NotificationKind.SUPPORT_ACCEPTED,
        {
          supportId: sup.id,
          diagnosisId: diagId,
          titleAr: sup.titleAr,
        },
        tx as Database,
      );
    });
  }

  async declineSuggestion(id: number, actorUserId?: number): Promise<void> {
    const sup = await this.diagnosesRepo.findPendingSuggestionById(
      this.diagnosesRepo.executor,
      id,
    );
    if (!sup) throw new AppError(ErrorCode.NOT_FOUND);

    await this.uow.execute(async (tx) => {
      await this.diagnosesRepo.updateAdviserSupport(tx, id, {
        suggestionStatus: 'DECLINED',
        updatedAt: new Date(),
      });

      await this.diagnosesRepo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'DIAGNOSIS_SUPPORT_DECLINED',
        targetType: 'DIAGNOSIS_SUPPORT',
        targetId: String(id),
      });

      await this.notifications.notify(
        sup.adviserId,
        NotificationKind.SUPPORT_DECLINED,
        {
          supportId: sup.id,
          titleAr: sup.titleAr,
        },
        tx as Database,
      );
    });
  }
}
