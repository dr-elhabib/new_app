import { Inject, Injectable } from '@nestjs/common';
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
import { and, eq, ilike, isNull, or } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  audiences,
  generalObjectives,
  humanTools,
  officialTextCategories,
  officialTexts,
  subObjectives,
  tcCategories,
} from '../db/schema/index';

@Injectable()
export class CardLookupsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  // ── 1. TC Categories ────────────────────────────────────────────────

  async listTcCategories(q?: string): Promise<TcCategoryDto[]> {
    const conditions = [isNull(tcCategories.archivedAt)];
    if (q?.trim()) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(tcCategories.nameAr, qTerm),
          ilike(tcCategories.code, qTerm),
          ilike(tcCategories.nameEn, qTerm),
        )!,
      );
    }
    const rows = await this.db
      .select()
      .from(tcCategories)
      .where(and(...conditions))
      .orderBy(tcCategories.nameAr);
    return rows.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      code: r.code,
      nameEn: r.nameEn,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    }));
  }

  async createTcCategory(input: CreateTcCategoryInput): Promise<TcCategoryDto> {
    const [created] = await this.db
      .insert(tcCategories)
      .values({
        nameAr: input.nameAr,
        code: input.code,
        nameEn: input.nameEn,
      })
      .returning();
    return {
      id: created!.id,
      nameAr: created!.nameAr,
      code: created!.code,
      nameEn: created!.nameEn,
      archivedAt: null,
    };
  }

  async updateTcCategory(id: number, input: UpdateTcCategoryInput): Promise<TcCategoryDto> {
    const [existing] = await this.db
      .select()
      .from(tcCategories)
      .where(and(eq(tcCategories.id, id), isNull(tcCategories.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(tcCategories)
      .set({
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
        updatedAt: new Date(),
      })
      .where(eq(tcCategories.id, id))
      .returning();

    return {
      id: updated!.id,
      nameAr: updated!.nameAr,
      code: updated!.code,
      nameEn: updated!.nameEn,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
    };
  }

  async archiveTcCategory(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(tcCategories)
      .where(and(eq(tcCategories.id, id), isNull(tcCategories.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(tcCategories)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(tcCategories.id, id));
  }

  // ── 2. Audiences ────────────────────────────────────────────────────

  async listAudiences(q?: string): Promise<AudienceDto[]> {
    const conditions = [isNull(audiences.archivedAt)];
    if (q?.trim()) {
      conditions.push(ilike(audiences.nameAr, `%${q.trim()}%`));
    }
    const rows = await this.db
      .select()
      .from(audiences)
      .where(and(...conditions))
      .orderBy(audiences.nameAr);
    return rows.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    }));
  }

  async createAudience(input: CreateAudienceInput): Promise<AudienceDto> {
    const [created] = await this.db
      .insert(audiences)
      .values({
        nameAr: input.nameAr,
      })
      .returning();
    return {
      id: created!.id,
      nameAr: created!.nameAr,
      archivedAt: null,
    };
  }

  async updateAudience(id: number, input: UpdateAudienceInput): Promise<AudienceDto> {
    const [existing] = await this.db
      .select()
      .from(audiences)
      .where(and(eq(audiences.id, id), isNull(audiences.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(audiences)
      .set({
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        updatedAt: new Date(),
      })
      .where(eq(audiences.id, id))
      .returning();

    return {
      id: updated!.id,
      nameAr: updated!.nameAr,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
    };
  }

  async archiveAudience(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(audiences)
      .where(and(eq(audiences.id, id), isNull(audiences.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(audiences)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(audiences.id, id));
  }

  // ── 3. General Objectives ───────────────────────────────────────────

  async listGeneralObjectives(q?: string): Promise<GeneralObjectiveDto[]> {
    const [objs, subs] = await Promise.all([
      this.db
        .select()
        .from(generalObjectives)
        .where(isNull(generalObjectives.archivedAt))
        .orderBy(generalObjectives.contentAr),
      this.db
        .select()
        .from(subObjectives)
        .where(isNull(subObjectives.archivedAt))
        .orderBy(subObjectives.contentAr),
    ]);

    const subMap = new Map<number, SubObjectiveDto[]>();
    for (const s of subs) {
      const list = subMap.get(s.objectiveId) ?? [];
      list.push({
        id: s.id,
        objectiveId: s.objectiveId,
        contentAr: s.contentAr,
        archivedAt: s.archivedAt ? s.archivedAt.toISOString() : null,
      });
      subMap.set(s.objectiveId, list);
    }

    let result: GeneralObjectiveDto[] = objs.map((r) => ({
      id: r.id,
      contentAr: r.contentAr,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
      subObjectives: subMap.get(r.id) ?? [],
    }));

    if (q?.trim()) {
      const needle = q.trim();
      result = result.filter(
        (o) =>
          o.contentAr.includes(needle) ||
          (o.subObjectives && o.subObjectives.some((s) => s.contentAr.includes(needle))),
      );
    }

    return result;
  }

  async createGeneralObjective(input: CreateGeneralObjectiveInput): Promise<GeneralObjectiveDto> {
    const [created] = await this.db
      .insert(generalObjectives)
      .values({
        contentAr: input.contentAr,
      })
      .returning();
    return {
      id: created!.id,
      contentAr: created!.contentAr,
      archivedAt: null,
      subObjectives: [],
    };
  }

  async updateGeneralObjective(
    id: number,
    input: UpdateGeneralObjectiveInput,
  ): Promise<GeneralObjectiveDto> {
    const [existing] = await this.db
      .select()
      .from(generalObjectives)
      .where(and(eq(generalObjectives.id, id), isNull(generalObjectives.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(generalObjectives)
      .set({
        ...(input.contentAr !== undefined ? { contentAr: input.contentAr } : {}),
        updatedAt: new Date(),
      })
      .where(eq(generalObjectives.id, id))
      .returning();

    const subs = await this.db
      .select()
      .from(subObjectives)
      .where(and(eq(subObjectives.objectiveId, id), isNull(subObjectives.archivedAt)))
      .orderBy(subObjectives.contentAr);

    return {
      id: updated!.id,
      contentAr: updated!.contentAr,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
      subObjectives: subs.map((s) => ({
        id: s.id,
        objectiveId: s.objectiveId,
        contentAr: s.contentAr,
        archivedAt: s.archivedAt ? s.archivedAt.toISOString() : null,
      })),
    };
  }

  async archiveGeneralObjective(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(generalObjectives)
      .where(and(eq(generalObjectives.id, id), isNull(generalObjectives.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(generalObjectives)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(generalObjectives.id, id));
  }

  async createSubObjective(
    objectiveId: number,
    input: CreateSubObjectiveInput,
  ): Promise<SubObjectiveDto> {
    const [parent] = await this.db
      .select()
      .from(generalObjectives)
      .where(and(eq(generalObjectives.id, objectiveId), isNull(generalObjectives.archivedAt)));
    if (!parent) throw new AppError(ErrorCode.NOT_FOUND);

    const [created] = await this.db
      .insert(subObjectives)
      .values({
        objectiveId,
        contentAr: input.contentAr,
      })
      .returning();

    return {
      id: created!.id,
      objectiveId: created!.objectiveId,
      contentAr: created!.contentAr,
      archivedAt: null,
    };
  }

  async updateSubObjective(
    id: number,
    input: UpdateSubObjectiveInput,
  ): Promise<SubObjectiveDto> {
    const [existing] = await this.db
      .select()
      .from(subObjectives)
      .where(and(eq(subObjectives.id, id), isNull(subObjectives.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(subObjectives)
      .set({
        ...(input.contentAr !== undefined ? { contentAr: input.contentAr } : {}),
        updatedAt: new Date(),
      })
      .where(eq(subObjectives.id, id))
      .returning();

    return {
      id: updated!.id,
      objectiveId: updated!.objectiveId,
      contentAr: updated!.contentAr,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
    };
  }

  async archiveSubObjective(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(subObjectives)
      .where(and(eq(subObjectives.id, id), isNull(subObjectives.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(subObjectives)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(subObjectives.id, id));
  }

  // ── 4. Human Tools ──────────────────────────────────────────────────

  async listHumanTools(q?: string): Promise<HumanToolDto[]> {
    const conditions = [isNull(humanTools.archivedAt)];
    if (q?.trim()) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(humanTools.firstName, qTerm),
          ilike(humanTools.lastName, qTerm),
          ilike(humanTools.address, qTerm),
        )!,
      );
    }
    const rows = await this.db
      .select()
      .from(humanTools)
      .where(and(...conditions))
      .orderBy(humanTools.lastName, humanTools.firstName);
    return rows.map((r) => ({
      id: r.id,
      firstName: r.firstName,
      lastName: r.lastName,
      address: r.address,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    }));
  }

  async createHumanTool(input: CreateHumanToolInput): Promise<HumanToolDto> {
    const [created] = await this.db
      .insert(humanTools)
      .values({
        firstName: input.firstName,
        lastName: input.lastName,
        address: input.address ?? null,
      })
      .returning();
    return {
      id: created!.id,
      firstName: created!.firstName,
      lastName: created!.lastName,
      address: created!.address,
      archivedAt: null,
    };
  }

  async updateHumanTool(id: number, input: UpdateHumanToolInput): Promise<HumanToolDto> {
    const [existing] = await this.db
      .select()
      .from(humanTools)
      .where(and(eq(humanTools.id, id), isNull(humanTools.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(humanTools)
      .set({
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        updatedAt: new Date(),
      })
      .where(eq(humanTools.id, id))
      .returning();

    return {
      id: updated!.id,
      firstName: updated!.firstName,
      lastName: updated!.lastName,
      address: updated!.address,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
    };
  }

  async archiveHumanTool(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(humanTools)
      .where(and(eq(humanTools.id, id), isNull(humanTools.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(humanTools)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(humanTools.id, id));
  }

  // ── 5. Official Text Categories ─────────────────────────────────────

  async listOfficialTextCategories(): Promise<OfficialTextCategoryDto[]> {
    const rows = await this.db
      .select()
      .from(officialTextCategories)
      .where(isNull(officialTextCategories.archivedAt))
      .orderBy(officialTextCategories.nameAr);
    return rows.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    }));
  }

  async createOfficialTextCategory(
    input: CreateOfficialTextCategoryInput,
  ): Promise<OfficialTextCategoryDto> {
    const [created] = await this.db
      .insert(officialTextCategories)
      .values({
        nameAr: input.nameAr,
      })
      .returning();
    return {
      id: created!.id,
      nameAr: created!.nameAr,
      archivedAt: null,
    };
  }

  async updateOfficialTextCategory(
    id: number,
    input: UpdateOfficialTextCategoryInput,
  ): Promise<OfficialTextCategoryDto> {
    const [existing] = await this.db
      .select()
      .from(officialTextCategories)
      .where(and(eq(officialTextCategories.id, id), isNull(officialTextCategories.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(officialTextCategories)
      .set({
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        updatedAt: new Date(),
      })
      .where(eq(officialTextCategories.id, id))
      .returning();

    return {
      id: updated!.id,
      nameAr: updated!.nameAr,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
    };
  }

  async archiveOfficialTextCategory(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(officialTextCategories)
      .where(and(eq(officialTextCategories.id, id), isNull(officialTextCategories.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(officialTextCategories)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(officialTextCategories.id, id));
  }

  // ── 6. Official Texts ───────────────────────────────────────────────

  async listOfficialTexts(q?: string): Promise<OfficialTextDto[]> {
    const conditions = [isNull(officialTexts.archivedAt)];
    if (q?.trim()) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(officialTexts.number, qTerm),
          ilike(officialTexts.titleAr, qTerm),
          ilike(officialTextCategories.nameAr, qTerm),
        )!,
      );
    }
    const rows = await this.db
      .select({
        id: officialTexts.id,
        number: officialTexts.number,
        titleAr: officialTexts.titleAr,
        date: officialTexts.date,
        categoryId: officialTexts.categoryId,
        archivedAt: officialTexts.archivedAt,
        categoryNameAr: officialTextCategories.nameAr,
      })
      .from(officialTexts)
      .leftJoin(
        officialTextCategories,
        eq(officialTexts.categoryId, officialTextCategories.id),
      )
      .where(and(...conditions))
      .orderBy(officialTexts.titleAr);

    return rows.map((r) => ({
      id: r.id,
      number: r.number,
      titleAr: r.titleAr,
      date: r.date,
      categoryId: r.categoryId,
      category: r.categoryNameAr
        ? { id: r.categoryId, nameAr: r.categoryNameAr, archivedAt: null }
        : undefined,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    }));
  }

  async createOfficialText(input: CreateOfficialTextInput): Promise<OfficialTextDto> {
    const [created] = await this.db
      .insert(officialTexts)
      .values({
        number: input.number,
        titleAr: input.titleAr,
        date: input.date,
        categoryId: input.categoryId,
      })
      .returning();

    return {
      id: created!.id,
      number: created!.number,
      titleAr: created!.titleAr,
      date: created!.date,
      categoryId: created!.categoryId,
      archivedAt: null,
    };
  }

  async updateOfficialText(id: number, input: UpdateOfficialTextInput): Promise<OfficialTextDto> {
    const [existing] = await this.db
      .select()
      .from(officialTexts)
      .where(and(eq(officialTexts.id, id), isNull(officialTexts.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const [updated] = await this.db
      .update(officialTexts)
      .set({
        ...(input.number !== undefined ? { number: input.number } : {}),
        ...(input.titleAr !== undefined ? { titleAr: input.titleAr } : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        updatedAt: new Date(),
      })
      .where(eq(officialTexts.id, id))
      .returning();

    return {
      id: updated!.id,
      number: updated!.number,
      titleAr: updated!.titleAr,
      date: updated!.date,
      categoryId: updated!.categoryId,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
    };
  }

  async archiveOfficialText(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(officialTexts)
      .where(and(eq(officialTexts.id, id), isNull(officialTexts.archivedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.db
      .update(officialTexts)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(officialTexts.id, id));
  }
}
