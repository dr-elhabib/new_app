import { Inject, Injectable } from '@nestjs/common';
import {
  type AudienceDto,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextCategoryDto,
  type OfficialTextDto,
  type SubObjectiveDto,
  type TcCategoryDto,
} from '@oriachad/shared';
import { and, eq, ilike, isNull, or } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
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
export class CardLookupsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  // ── 1. TC Categories ────────────────────────────────────────────────

  async listTcCategories(executor: Executor = this.db, q?: string): Promise<TcCategoryDto[]> {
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
    const rows = await executor
      .select()
      .from(tcCategories)
      .where(and(...conditions))
      .orderBy(tcCategories.nameAr);
    return rows.map(toTcCategoryDto);
  }

  async findTcCategoryById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(tcCategories)
      .where(and(eq(tcCategories.id, id), isNull(tcCategories.archivedAt)));
    return row ?? null;
  }

  async insertTcCategory(
    executor: Executor = this.db,
    values: typeof tcCategories.$inferInsert,
  ): Promise<TcCategoryDto> {
    const [created] = await executor.insert(tcCategories).values(values).returning();
    return toTcCategoryDto(created!);
  }

  async updateTcCategory(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof tcCategories.$inferInsert>,
  ): Promise<TcCategoryDto> {
    const [updated] = await executor
      .update(tcCategories)
      .set(values)
      .where(eq(tcCategories.id, id))
      .returning();
    return toTcCategoryDto(updated!);
  }

  // ── 2. Audiences ────────────────────────────────────────────────────

  async listAudiences(executor: Executor = this.db, q?: string): Promise<AudienceDto[]> {
    const conditions = [isNull(audiences.archivedAt)];
    if (q?.trim()) conditions.push(ilike(audiences.nameAr, `%${q.trim()}%`));
    const rows = await executor
      .select()
      .from(audiences)
      .where(and(...conditions))
      .orderBy(audiences.nameAr);
    return rows.map(toAudienceDto);
  }

  async findAudienceById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(audiences)
      .where(and(eq(audiences.id, id), isNull(audiences.archivedAt)));
    return row ?? null;
  }

  async insertAudience(
    executor: Executor = this.db,
    values: typeof audiences.$inferInsert,
  ): Promise<AudienceDto> {
    const [created] = await executor.insert(audiences).values(values).returning();
    return toAudienceDto(created!);
  }

  async updateAudience(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof audiences.$inferInsert>,
  ): Promise<AudienceDto> {
    const [updated] = await executor
      .update(audiences)
      .set(values)
      .where(eq(audiences.id, id))
      .returning();
    return toAudienceDto(updated!);
  }

  // ── 3. General Objectives & Sub-Objectives ──────────────────────────

  async listGeneralObjectives(
    executor: Executor = this.db,
    q?: string,
  ): Promise<GeneralObjectiveDto[]> {
    const [objs, subs] = await Promise.all([
      executor
        .select()
        .from(generalObjectives)
        .where(isNull(generalObjectives.archivedAt))
        .orderBy(generalObjectives.contentAr),
      executor
        .select()
        .from(subObjectives)
        .where(isNull(subObjectives.archivedAt))
        .orderBy(subObjectives.contentAr),
    ]);

    const subMap = new Map<number, SubObjectiveDto[]>();
    for (const s of subs) {
      const list = subMap.get(s.objectiveId) ?? [];
      list.push(toSubObjectiveDto(s));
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

  async findGeneralObjectiveById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(generalObjectives)
      .where(and(eq(generalObjectives.id, id), isNull(generalObjectives.archivedAt)));
    return row ?? null;
  }

  async insertGeneralObjective(
    executor: Executor = this.db,
    values: typeof generalObjectives.$inferInsert,
  ): Promise<GeneralObjectiveDto> {
    const [created] = await executor.insert(generalObjectives).values(values).returning();
    return {
      id: created!.id,
      contentAr: created!.contentAr,
      archivedAt: null,
      subObjectives: [],
    };
  }

  async updateGeneralObjective(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof generalObjectives.$inferInsert>,
  ): Promise<GeneralObjectiveDto> {
    const [updated] = await executor
      .update(generalObjectives)
      .set(values)
      .where(eq(generalObjectives.id, id))
      .returning();

    const subs = await executor
      .select()
      .from(subObjectives)
      .where(and(eq(subObjectives.objectiveId, id), isNull(subObjectives.archivedAt)))
      .orderBy(subObjectives.contentAr);

    return {
      id: updated!.id,
      contentAr: updated!.contentAr,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
      subObjectives: subs.map(toSubObjectiveDto),
    };
  }

  async findSubObjectiveById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(subObjectives)
      .where(and(eq(subObjectives.id, id), isNull(subObjectives.archivedAt)));
    return row ?? null;
  }

  async insertSubObjective(
    executor: Executor = this.db,
    values: typeof subObjectives.$inferInsert,
  ): Promise<SubObjectiveDto> {
    const [created] = await executor.insert(subObjectives).values(values).returning();
    return toSubObjectiveDto(created!);
  }

  async updateSubObjective(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof subObjectives.$inferInsert>,
  ): Promise<SubObjectiveDto> {
    const [updated] = await executor
      .update(subObjectives)
      .set(values)
      .where(eq(subObjectives.id, id))
      .returning();
    return toSubObjectiveDto(updated!);
  }

  // ── 4. Human Tools ──────────────────────────────────────────────────

  async listHumanTools(executor: Executor = this.db, q?: string): Promise<HumanToolDto[]> {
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
    const rows = await executor
      .select()
      .from(humanTools)
      .where(and(...conditions))
      .orderBy(humanTools.lastName, humanTools.firstName);
    return rows.map(toHumanToolDto);
  }

  async findHumanToolById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(humanTools)
      .where(and(eq(humanTools.id, id), isNull(humanTools.archivedAt)));
    return row ?? null;
  }

  async insertHumanTool(
    executor: Executor = this.db,
    values: typeof humanTools.$inferInsert,
  ): Promise<HumanToolDto> {
    const [created] = await executor.insert(humanTools).values(values).returning();
    return toHumanToolDto(created!);
  }

  async updateHumanTool(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof humanTools.$inferInsert>,
  ): Promise<HumanToolDto> {
    const [updated] = await executor
      .update(humanTools)
      .set(values)
      .where(eq(humanTools.id, id))
      .returning();
    return toHumanToolDto(updated!);
  }

  // ── 5. Official Text Categories ─────────────────────────────────────

  async listOfficialTextCategories(
    executor: Executor = this.db,
  ): Promise<OfficialTextCategoryDto[]> {
    const rows = await executor
      .select()
      .from(officialTextCategories)
      .where(isNull(officialTextCategories.archivedAt))
      .orderBy(officialTextCategories.nameAr);
    return rows.map(toOfficialTextCategoryDto);
  }

  async findOfficialTextCategoryById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(officialTextCategories)
      .where(and(eq(officialTextCategories.id, id), isNull(officialTextCategories.archivedAt)));
    return row ?? null;
  }

  async insertOfficialTextCategory(
    executor: Executor = this.db,
    values: typeof officialTextCategories.$inferInsert,
  ): Promise<OfficialTextCategoryDto> {
    const [created] = await executor.insert(officialTextCategories).values(values).returning();
    return toOfficialTextCategoryDto(created!);
  }

  async updateOfficialTextCategory(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof officialTextCategories.$inferInsert>,
  ): Promise<OfficialTextCategoryDto> {
    const [updated] = await executor
      .update(officialTextCategories)
      .set(values)
      .where(eq(officialTextCategories.id, id))
      .returning();
    return toOfficialTextCategoryDto(updated!);
  }

  // ── 6. Official Texts ───────────────────────────────────────────────

  async listOfficialTexts(executor: Executor = this.db, q?: string): Promise<OfficialTextDto[]> {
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
    const rows = await executor
      .select({
        id: officialTexts.id,
        number: officialTexts.number,
        titleAr: officialTexts.titleAr,
        date: officialTexts.date,
        categoryId: officialTexts.categoryId,
        fileUrl: officialTexts.fileUrl,
        descriptionHtml: officialTexts.descriptionHtml,
        archivedAt: officialTexts.archivedAt,
        categoryNameAr: officialTextCategories.nameAr,
      })
      .from(officialTexts)
      .leftJoin(officialTextCategories, eq(officialTexts.categoryId, officialTextCategories.id))
      .where(and(...conditions))
      .orderBy(officialTexts.titleAr);

    return rows.map((r) => ({
      id: r.id,
      number: r.number,
      titleAr: r.titleAr,
      date: r.date,
      categoryId: r.categoryId,
      fileUrl: r.fileUrl,
      descriptionHtml: r.descriptionHtml,
      category: r.categoryNameAr
        ? { id: r.categoryId, nameAr: r.categoryNameAr, archivedAt: null }
        : undefined,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    }));
  }

  async findOfficialTextById(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select()
      .from(officialTexts)
      .where(and(eq(officialTexts.id, id), isNull(officialTexts.archivedAt)));
    return row ?? null;
  }

  async insertOfficialText(
    executor: Executor = this.db,
    values: typeof officialTexts.$inferInsert,
  ): Promise<OfficialTextDto> {
    const [created] = await executor.insert(officialTexts).values(values).returning();
    return {
      id: created!.id,
      number: created!.number,
      titleAr: created!.titleAr,
      date: created!.date,
      categoryId: created!.categoryId,
      fileUrl: created!.fileUrl,
      descriptionHtml: created!.descriptionHtml,
      archivedAt: null,
    };
  }

  async updateOfficialText(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof officialTexts.$inferInsert>,
  ): Promise<OfficialTextDto> {
    const [updated] = await executor
      .update(officialTexts)
      .set(values)
      .where(eq(officialTexts.id, id))
      .returning();
    return {
      id: updated!.id,
      number: updated!.number,
      titleAr: updated!.titleAr,
      date: updated!.date,
      categoryId: updated!.categoryId,
      fileUrl: updated!.fileUrl,
      descriptionHtml: updated!.descriptionHtml,
      archivedAt: updated!.archivedAt ? updated!.archivedAt.toISOString() : null,
    };
  }
}

function toTcCategoryDto(r: typeof tcCategories.$inferSelect): TcCategoryDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    code: r.code,
    nameEn: r.nameEn,
    archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
  };
}

function toAudienceDto(r: typeof audiences.$inferSelect): AudienceDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
  };
}

function toSubObjectiveDto(r: typeof subObjectives.$inferSelect): SubObjectiveDto {
  return {
    id: r.id,
    objectiveId: r.objectiveId,
    contentAr: r.contentAr,
    archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
  };
}

function toHumanToolDto(r: typeof humanTools.$inferSelect): HumanToolDto {
  return {
    id: r.id,
    firstName: r.firstName,
    lastName: r.lastName,
    address: r.address,
    archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
  };
}

function toOfficialTextCategoryDto(
  r: typeof officialTextCategories.$inferSelect,
): OfficialTextCategoryDto {
  return {
    id: r.id,
    nameAr: r.nameAr,
    archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
  };
}
