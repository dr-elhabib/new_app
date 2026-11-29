import { Inject, Injectable } from '@nestjs/common';
import {
  type ReferenceCardDto,
  type SubObjectiveDto,
  type TcCategoryDto,
} from '@oriachad/shared';
import { and, asc, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  audiences,
  auditLog,
  cardPublications,
  diagnoses,
  generalObjectives,
  humanTools,
  officialTexts,
  referenceCardAudiences,
  referenceCardDiagnoses,
  referenceCardHumanTools,
  referenceCardObjectives,
  referenceCardOfficialTexts,
  referenceCards,
  referenceCardSteps,
  subObjectives,
  tcCategories,
} from '../db/schema/index';

export type ReferenceCardDbRow = typeof referenceCards.$inferSelect;
export type ReferenceCardStepDbRow = typeof referenceCardSteps.$inferSelect;

export interface ReferenceCardJoinIds {
  audienceIds?: number[];
  objectiveIds?: number[];
  humanToolIds?: number[];
  diagnosisIds?: number[];
  officialTextIds?: number[];
}

export interface ReferenceCardListFilters {
  audience?: string;
  category?: string;
  q?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class ReferenceCardsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async listCardsWithSteps(
    executor: Executor = this.db,
    filters?: ReferenceCardListFilters,
  ): Promise<ReferenceCardDto[]> {
    const conditions = [isNull(referenceCards.archivedAt)];
    if (filters?.audience) conditions.push(eq(referenceCards.audience, filters.audience as never));
    if (filters?.category) conditions.push(eq(referenceCards.category, filters.category));
    if (filters?.q?.trim()) {
      const q = `%${filters.q.trim()}%`;
      conditions.push(
        or(
          ilike(referenceCards.titleAr, q),
          ilike(referenceCards.code, q),
          ilike(referenceCards.category, q),
        )!,
      );
    }

    const sortOrderFn = filters?.sortOrder === 'desc' ? desc : asc;
    let orderClause = [asc(referenceCards.id)];
    if (filters?.sortBy === 'titleAr') orderClause = [sortOrderFn(referenceCards.titleAr)];
    else if (filters?.sortBy === 'code') orderClause = [sortOrderFn(referenceCards.code)];
    else if (filters?.sortBy === 'category') orderClause = [sortOrderFn(referenceCards.category)];
    else if (filters?.sortBy === 'version') orderClause = [sortOrderFn(referenceCards.version)];
    else if (filters?.sortBy === 'id') orderClause = [sortOrderFn(referenceCards.id)];

    const cards = await executor
      .select()
      .from(referenceCards)
      .where(and(...conditions))
      .orderBy(...orderClause);

    if (cards.length === 0) return [];

    const allSteps = await executor
      .select()
      .from(referenceCardSteps)
      .where(inArray(referenceCardSteps.referenceCardId, cards.map((c) => c.id)))
      .orderBy(referenceCardSteps.position);

    const stepsByCard = new Map<number, ReferenceCardStepDbRow[]>();
    for (const s of allSteps) {
      const list = stepsByCard.get(s.referenceCardId) ?? [];
      list.push(s);
      stepsByCard.set(s.referenceCardId, list);
    }

    return Promise.all(
      cards.map((card) => this.toDto(executor, card, stepsByCard.get(card.id) ?? [])),
    );
  }

  async findById(executor: Executor = this.db, id: number): Promise<ReferenceCardDbRow | null> {
    const [card] = await executor
      .select()
      .from(referenceCards)
      .where(and(eq(referenceCards.id, id), isNull(referenceCards.archivedAt)));
    return card ?? null;
  }

  async findByCode(executor: Executor = this.db, code: string): Promise<{ id: number } | null> {
    const [row] = await executor
      .select({ id: referenceCards.id })
      .from(referenceCards)
      .where(and(eq(referenceCards.code, code), isNull(referenceCards.archivedAt)));
    return row ?? null;
  }

  async findSteps(executor: Executor = this.db, cardId: number): Promise<ReferenceCardStepDbRow[]> {
    return executor
      .select()
      .from(referenceCardSteps)
      .where(eq(referenceCardSteps.referenceCardId, cardId))
      .orderBy(referenceCardSteps.position);
  }

  async insertCard(
    executor: Executor,
    values: typeof referenceCards.$inferInsert,
  ): Promise<ReferenceCardDbRow | null> {
    const [card] = await executor.insert(referenceCards).values(values).returning();
    return card ?? null;
  }

  async updateCard(
    executor: Executor,
    id: number,
    values: Partial<typeof referenceCards.$inferInsert>,
  ): Promise<ReferenceCardDbRow | null> {
    const [updated] = await executor
      .update(referenceCards)
      .set(values)
      .where(eq(referenceCards.id, id))
      .returning();
    return updated ?? null;
  }

  async replaceSteps(
    executor: Executor,
    cardId: number,
    steps: Array<Omit<typeof referenceCardSteps.$inferInsert, 'referenceCardId'>>,
  ): Promise<ReferenceCardStepDbRow[]> {
    await executor.delete(referenceCardSteps).where(eq(referenceCardSteps.referenceCardId, cardId));
    if (steps.length === 0) return [];
    return executor
      .insert(referenceCardSteps)
      .values(steps.map((s) => ({ ...s, referenceCardId: cardId })))
      .returning();
  }

  async setJoins(
    executor: Executor,
    cardId: number,
    input: ReferenceCardJoinIds,
  ): Promise<void> {
    const tasks: Promise<void>[] = [];

    if (input.audienceIds !== undefined) {
      const ids = input.audienceIds;
      tasks.push(
        (async () => {
          await executor.delete(referenceCardAudiences).where(eq(referenceCardAudiences.referenceCardId, cardId));
          if (ids.length > 0) {
            await executor
              .insert(referenceCardAudiences)
              .values(ids.map((audienceId) => ({ referenceCardId: cardId, audienceId })));
          }
        })(),
      );
    }
    if (input.objectiveIds !== undefined) {
      const ids = input.objectiveIds;
      tasks.push(
        (async () => {
          await executor.delete(referenceCardObjectives).where(eq(referenceCardObjectives.referenceCardId, cardId));
          if (ids.length > 0) {
            await executor
              .insert(referenceCardObjectives)
              .values(ids.map((objectiveId) => ({ referenceCardId: cardId, objectiveId })));
          }
        })(),
      );
    }
    if (input.humanToolIds !== undefined) {
      const ids = input.humanToolIds;
      tasks.push(
        (async () => {
          await executor.delete(referenceCardHumanTools).where(eq(referenceCardHumanTools.referenceCardId, cardId));
          if (ids.length > 0) {
            await executor
              .insert(referenceCardHumanTools)
              .values(ids.map((humanToolId) => ({ referenceCardId: cardId, humanToolId })));
          }
        })(),
      );
    }
    if (input.diagnosisIds !== undefined) {
      const ids = input.diagnosisIds;
      tasks.push(
        (async () => {
          await executor.delete(referenceCardDiagnoses).where(eq(referenceCardDiagnoses.referenceCardId, cardId));
          if (ids.length > 0) {
            await executor
              .insert(referenceCardDiagnoses)
              .values(ids.map((diagnosisId) => ({ referenceCardId: cardId, diagnosisId })));
          }
        })(),
      );
    }
    if (input.officialTextIds !== undefined) {
      const ids = input.officialTextIds;
      tasks.push(
        (async () => {
          await executor
            .delete(referenceCardOfficialTexts)
            .where(eq(referenceCardOfficialTexts.referenceCardId, cardId));
          if (ids.length > 0) {
            await executor
              .insert(referenceCardOfficialTexts)
              .values(ids.map((officialTextId) => ({ referenceCardId: cardId, officialTextId })));
          }
        })(),
      );
    }

    await Promise.all(tasks);
  }

  async recordPublication(
    executor: Executor,
    values: typeof cardPublications.$inferInsert,
  ): Promise<void> {
    await executor.insert(cardPublications).values(values);
  }

  async recordAudit(executor: Executor, entry: typeof auditLog.$inferInsert): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }

  async findCategoryById(
    executor: Executor = this.db,
    categoryId: number,
  ): Promise<typeof tcCategories.$inferSelect | null> {
    const [cat] = await executor.select().from(tcCategories).where(eq(tcCategories.id, categoryId));
    return cat ?? null;
  }

  async listCodesByPrefix(executor: Executor = this.db, prefix: string): Promise<string[]> {
    const rows = await executor
      .select({ code: referenceCards.code })
      .from(referenceCards)
      .where(and(isNull(referenceCards.archivedAt), ilike(referenceCards.code, `${prefix}-%`)));
    return rows.map((r) => r.code);
  }

  async toDto(
    executor: Executor,
    card: ReferenceCardDbRow,
    steps: ReferenceCardStepDbRow[],
  ): Promise<ReferenceCardDto> {
    const [categoryRow, audienceRows, objectiveRows, humanToolRows, diagnosisRows, officialTextRows] =
      await Promise.all([
        card.categoryId
          ? executor
              .select()
              .from(tcCategories)
              .where(eq(tcCategories.id, card.categoryId))
              .then(([r]) => r ?? null)
          : Promise.resolve(null),
        executor
          .select({ id: audiences.id, nameAr: audiences.nameAr, archivedAt: audiences.archivedAt })
          .from(referenceCardAudiences)
          .innerJoin(audiences, eq(referenceCardAudiences.audienceId, audiences.id))
          .where(eq(referenceCardAudiences.referenceCardId, card.id)),
        executor
          .select({
            id: generalObjectives.id,
            contentAr: generalObjectives.contentAr,
            archivedAt: generalObjectives.archivedAt,
          })
          .from(referenceCardObjectives)
          .innerJoin(generalObjectives, eq(referenceCardObjectives.objectiveId, generalObjectives.id))
          .where(eq(referenceCardObjectives.referenceCardId, card.id)),
        executor
          .select({
            id: humanTools.id,
            firstName: humanTools.firstName,
            lastName: humanTools.lastName,
            address: humanTools.address,
            archivedAt: humanTools.archivedAt,
          })
          .from(referenceCardHumanTools)
          .innerJoin(humanTools, eq(referenceCardHumanTools.humanToolId, humanTools.id))
          .where(eq(referenceCardHumanTools.referenceCardId, card.id)),
        executor
          .select({
            id: diagnoses.id,
            titleAr: diagnoses.titleAr,
            categoryAr: diagnoses.categoryAr,
            archivedAt: diagnoses.archivedAt,
          })
          .from(referenceCardDiagnoses)
          .innerJoin(diagnoses, eq(referenceCardDiagnoses.diagnosisId, diagnoses.id))
          .where(eq(referenceCardDiagnoses.referenceCardId, card.id)),
        executor
          .select({
            id: officialTexts.id,
            number: officialTexts.number,
            titleAr: officialTexts.titleAr,
            date: officialTexts.date,
            categoryId: officialTexts.categoryId,
            fileUrl: officialTexts.fileUrl,
            descriptionHtml: officialTexts.descriptionHtml,
            archivedAt: officialTexts.archivedAt,
          })
          .from(referenceCardOfficialTexts)
          .innerJoin(officialTexts, eq(referenceCardOfficialTexts.officialTextId, officialTexts.id))
          .where(eq(referenceCardOfficialTexts.referenceCardId, card.id)),
      ]);

    const objIds = objectiveRows.map((o) => o.id);
    const subRows =
      objIds.length > 0
        ? await executor
            .select()
            .from(subObjectives)
            .where(and(inArray(subObjectives.objectiveId, objIds), isNull(subObjectives.archivedAt)))
            .orderBy(subObjectives.contentAr)
        : [];
    const subMap = new Map<number, SubObjectiveDto[]>();
    for (const s of subRows) {
      const list = subMap.get(s.objectiveId) ?? [];
      list.push({
        id: s.id,
        objectiveId: s.objectiveId,
        contentAr: s.contentAr,
        archivedAt: s.archivedAt ? s.archivedAt.toISOString() : null,
      });
      subMap.set(s.objectiveId, list);
    }

    const categoryLookup: TcCategoryDto | null = categoryRow
      ? {
          id: categoryRow.id,
          nameAr: categoryRow.nameAr,
          code: categoryRow.code,
          nameEn: categoryRow.nameEn,
          archivedAt: categoryRow.archivedAt ? categoryRow.archivedAt.toISOString() : null,
        }
      : null;

    return {
      id: card.id,
      code: card.code,
      titleAr: card.titleAr,
      category: card.category,
      categoryId: card.categoryId,
      categoryLookup,
      audience: card.audience as never,
      timeType: card.timeType,
      isPermanent: card.isPermanent,
      materielToots: card.materielToots,
      feedback: card.feedback,
      image: card.image,
      runMonth: card.runMonth,
      runWeek: card.runWeek,
      version: card.version,
      publishedVersion: card.publishedVersion,
      changelog: card.changelog ?? [],
      archivedAt: card.archivedAt ? card.archivedAt.toISOString() : null,
      steps: steps.map((s) => ({
        id: s.id,
        position: s.position,
        titleAr: s.titleAr,
        kind: s.kind as never,
        target: s.target,
        dependsOnPositions: s.dependsOnPositions ?? [],
      })),
      audiences: audienceRows.map((a) => ({
        id: a.id,
        nameAr: a.nameAr,
        archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
      })),
      objectives: objectiveRows.map((o) => ({
        id: o.id,
        contentAr: o.contentAr,
        archivedAt: o.archivedAt ? o.archivedAt.toISOString() : null,
        subObjectives: subMap.get(o.id) ?? [],
      })),
      humanTools: humanToolRows.map((h) => ({
        id: h.id,
        firstName: h.firstName,
        lastName: h.lastName,
        address: h.address,
        archivedAt: h.archivedAt ? h.archivedAt.toISOString() : null,
      })),
      diagnoses: diagnosisRows.map((d) => ({
        id: d.id,
        titleAr: d.titleAr,
        categoryAr: d.categoryAr,
        archivedAt: d.archivedAt ? d.archivedAt.toISOString() : null,
      })),
      officialTexts: officialTextRows.map((ot) => ({
        id: ot.id,
        number: ot.number,
        titleAr: ot.titleAr,
        date: ot.date,
        categoryId: ot.categoryId,
        fileUrl: ot.fileUrl,
        descriptionHtml: ot.descriptionHtml,
        archivedAt: ot.archivedAt ? ot.archivedAt.toISOString() : null,
      })),
    };
  }
}
