import { Injectable } from '@nestjs/common';
import {
  AppError,
  type AudienceDto,
  type CreateAudienceInput,
  type CreateGeneralObjectiveInput,
  type CreateHumanToolInput,
  type CreateOfficialTextCategoryInput,
  type CreateOfficialTextInput,
  type CreateSubObjectiveInput,
  type CreateTcCategoryInput,
  ErrorCode,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextCategoryDto,
  type OfficialTextDto,
  type SubObjectiveDto,
  type TcCategoryDto,
  type UpdateAudienceInput,
  type UpdateGeneralObjectiveInput,
  type UpdateHumanToolInput,
  type UpdateOfficialTextCategoryInput,
  type UpdateOfficialTextInput,
  type UpdateSubObjectiveInput,
  type UpdateTcCategoryInput,
} from '@oriachad/shared';
import { AuditService } from '../common/audit.service';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { CardLookupsRepository } from './card-lookups.repository';

@Injectable()
export class CardLookupsService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: CardLookupsRepository,
    private readonly audit: AuditService,
  ) {}

  private async audited<T>(
    action: string,
    targetType: string,
    fn: (tx: Executor) => Promise<{ id: number; result: T }>,
  ): Promise<T> {
    return this.uow.execute(async (tx) => {
      const { id, result } = await fn(tx);
      await this.audit.record(tx, {
        actorUserId: null,
        action,
        targetType,
        targetId: String(id),
      });
      return result;
    });
  }

  // ── 1. TC Categories ────────────────────────────────────────────────

  listTcCategories(q?: string): Promise<TcCategoryDto[]> {
    return this.repo.listTcCategories(this.repo.executor, q);
  }

  createTcCategory(input: CreateTcCategoryInput): Promise<TcCategoryDto> {
    return this.audited('TC_CATEGORY_CREATED', 'tc_category', async (tx) => {
      const row = await this.repo.insertTcCategory(tx, {
        nameAr: input.nameAr,
        code: input.code,
        nameEn: input.nameEn,
      });
      return { id: row.id, result: row };
    });
  }

  async updateTcCategory(id: number, input: UpdateTcCategoryInput): Promise<TcCategoryDto> {
    return this.audited('TC_CATEGORY_UPDATED', 'tc_category', async (tx) => {
      const existing = await this.repo.findTcCategoryById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateTcCategory(tx, id, {
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveTcCategory(id: number): Promise<void> {
    await this.audited('TC_CATEGORY_ARCHIVED', 'tc_category', async (tx) => {
      const existing = await this.repo.findTcCategoryById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateTcCategory(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── 2. Audiences ────────────────────────────────────────────────────

  listAudiences(q?: string): Promise<AudienceDto[]> {
    return this.repo.listAudiences(this.repo.executor, q);
  }

  createAudience(input: CreateAudienceInput): Promise<AudienceDto> {
    return this.audited('AUDIENCE_CREATED', 'audience', async (tx) => {
      const row = await this.repo.insertAudience(tx, { nameAr: input.nameAr });
      return { id: row.id, result: row };
    });
  }

  async updateAudience(id: number, input: UpdateAudienceInput): Promise<AudienceDto> {
    return this.audited('AUDIENCE_UPDATED', 'audience', async (tx) => {
      const existing = await this.repo.findAudienceById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateAudience(tx, id, {
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveAudience(id: number): Promise<void> {
    await this.audited('AUDIENCE_ARCHIVED', 'audience', async (tx) => {
      const existing = await this.repo.findAudienceById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateAudience(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── 3. General Objectives & Sub-Objectives ──────────────────────────

  listGeneralObjectives(q?: string): Promise<GeneralObjectiveDto[]> {
    return this.repo.listGeneralObjectives(this.repo.executor, q);
  }

  createGeneralObjective(input: CreateGeneralObjectiveInput): Promise<GeneralObjectiveDto> {
    return this.audited('GENERAL_OBJECTIVE_CREATED', 'general_objective', async (tx) => {
      const row = await this.repo.insertGeneralObjective(tx, { contentAr: input.contentAr });
      return { id: row.id, result: row };
    });
  }

  async updateGeneralObjective(
    id: number,
    input: UpdateGeneralObjectiveInput,
  ): Promise<GeneralObjectiveDto> {
    return this.audited('GENERAL_OBJECTIVE_UPDATED', 'general_objective', async (tx) => {
      const existing = await this.repo.findGeneralObjectiveById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateGeneralObjective(tx, id, {
        ...(input.contentAr !== undefined ? { contentAr: input.contentAr } : {}),
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveGeneralObjective(id: number): Promise<void> {
    await this.audited('GENERAL_OBJECTIVE_ARCHIVED', 'general_objective', async (tx) => {
      const existing = await this.repo.findGeneralObjectiveById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateGeneralObjective(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  async createSubObjective(
    objectiveId: number,
    input: CreateSubObjectiveInput,
  ): Promise<SubObjectiveDto> {
    return this.audited('SUB_OBJECTIVE_CREATED', 'sub_objective', async (tx) => {
      const parent = await this.repo.findGeneralObjectiveById(tx, objectiveId);
      if (!parent) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.insertSubObjective(tx, {
        objectiveId,
        contentAr: input.contentAr,
      });
      return { id: row.id, result: row };
    });
  }

  async updateSubObjective(
    id: number,
    input: UpdateSubObjectiveInput,
  ): Promise<SubObjectiveDto> {
    return this.audited('SUB_OBJECTIVE_UPDATED', 'sub_objective', async (tx) => {
      const existing = await this.repo.findSubObjectiveById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateSubObjective(tx, id, {
        ...(input.contentAr !== undefined ? { contentAr: input.contentAr } : {}),
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveSubObjective(id: number): Promise<void> {
    await this.audited('SUB_OBJECTIVE_ARCHIVED', 'sub_objective', async (tx) => {
      const existing = await this.repo.findSubObjectiveById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateSubObjective(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── 4. Human Tools ──────────────────────────────────────────────────

  listHumanTools(q?: string): Promise<HumanToolDto[]> {
    return this.repo.listHumanTools(this.repo.executor, q);
  }

  createHumanTool(input: CreateHumanToolInput): Promise<HumanToolDto> {
    return this.audited('HUMAN_TOOL_CREATED', 'human_tool', async (tx) => {
      const row = await this.repo.insertHumanTool(tx, {
        firstName: input.firstName,
        lastName: input.lastName,
        address: input.address ?? null,
      });
      return { id: row.id, result: row };
    });
  }

  async updateHumanTool(id: number, input: UpdateHumanToolInput): Promise<HumanToolDto> {
    return this.audited('HUMAN_TOOL_UPDATED', 'human_tool', async (tx) => {
      const existing = await this.repo.findHumanToolById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateHumanTool(tx, id, {
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveHumanTool(id: number): Promise<void> {
    await this.audited('HUMAN_TOOL_ARCHIVED', 'human_tool', async (tx) => {
      const existing = await this.repo.findHumanToolById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateHumanTool(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── 5. Official Text Categories ─────────────────────────────────────

  listOfficialTextCategories(): Promise<OfficialTextCategoryDto[]> {
    return this.repo.listOfficialTextCategories(this.repo.executor);
  }

  createOfficialTextCategory(
    input: CreateOfficialTextCategoryInput,
  ): Promise<OfficialTextCategoryDto> {
    return this.audited('OFFICIAL_TEXT_CATEGORY_CREATED', 'official_text_category', async (tx) => {
      const row = await this.repo.insertOfficialTextCategory(tx, { nameAr: input.nameAr });
      return { id: row.id, result: row };
    });
  }

  async updateOfficialTextCategory(
    id: number,
    input: UpdateOfficialTextCategoryInput,
  ): Promise<OfficialTextCategoryDto> {
    return this.audited('OFFICIAL_TEXT_CATEGORY_UPDATED', 'official_text_category', async (tx) => {
      const existing = await this.repo.findOfficialTextCategoryById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateOfficialTextCategory(tx, id, {
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveOfficialTextCategory(id: number): Promise<void> {
    await this.audited('OFFICIAL_TEXT_CATEGORY_ARCHIVED', 'official_text_category', async (tx) => {
      const existing = await this.repo.findOfficialTextCategoryById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateOfficialTextCategory(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── 6. Official Texts ───────────────────────────────────────────────

  listOfficialTexts(q?: string): Promise<OfficialTextDto[]> {
    return this.repo.listOfficialTexts(this.repo.executor, q);
  }

  createOfficialText(input: CreateOfficialTextInput): Promise<OfficialTextDto> {
    return this.audited('OFFICIAL_TEXT_CREATED', 'official_text', async (tx) => {
      const row = await this.repo.insertOfficialText(tx, {
        number: input.number,
        titleAr: input.titleAr,
        date: input.date,
        categoryId: input.categoryId,
        fileUrl: input.fileUrl ?? null,
        descriptionHtml: input.descriptionHtml ?? null,
      });
      return { id: row.id, result: row };
    });
  }

  async updateOfficialText(id: number, input: UpdateOfficialTextInput): Promise<OfficialTextDto> {
    return this.audited('OFFICIAL_TEXT_UPDATED', 'official_text', async (tx) => {
      const existing = await this.repo.findOfficialTextById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateOfficialText(tx, id, {
        ...(input.number !== undefined ? { number: input.number } : {}),
        ...(input.titleAr !== undefined ? { titleAr: input.titleAr } : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.fileUrl !== undefined ? { fileUrl: input.fileUrl } : {}),
        ...(input.descriptionHtml !== undefined ? { descriptionHtml: input.descriptionHtml } : {}),
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveOfficialText(id: number): Promise<void> {
    await this.audited('OFFICIAL_TEXT_ARCHIVED', 'official_text', async (tx) => {
      const existing = await this.repo.findOfficialTextById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateOfficialText(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }
}
