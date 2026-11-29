import { Inject, Injectable } from '@nestjs/common';
import {
  type PublicationTarget,
  type SubObjectiveDto,
  type TcCategoryDto,
  type TechnicalCardDetail,
  type TechnicalCardRow,
  type TechnicalCardStepDto,
} from '@oriachad/shared';
import { and, eq, ilike, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  audiences,
  diagnoses,
  generalObjectives,
  humanTools,
  officialTexts,
  programItems,
  referenceCardAudiences,
  referenceCardDiagnoses,
  referenceCardHumanTools,
  referenceCardObjectives,
  referenceCardOfficialTexts,
  referenceCards,
  referenceCardSteps,
  subObjectives,
  tcCategories,
  technicalCardAudiences,
  technicalCardDiagnoses,
  technicalCardHumanTools,
  technicalCardObjectives,
  technicalCardOfficialTexts,
  technicalCards,
  technicalCardSteps,
  users,
} from '../db/schema/index';

export interface TechnicalCardListFilters {
  origin?: string;
  q?: string;
  category?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface TechnicalCardJoinIds {
  audienceIds?: number[];
  objectiveIds?: number[];
  humanToolIds?: number[];
  diagnosisIds?: number[];
  officialTextIds?: number[];
}

export type TechnicalCardDbRow = typeof technicalCards.$inferSelect;
export type TechnicalCardStepDbRow = typeof technicalCardSteps.$inferSelect;
export type ReferenceCardDbRow = typeof referenceCards.$inferSelect;
export type ReferenceCardStepDbRow = typeof referenceCardSteps.$inferSelect;

@Injectable()
export class TechnicalCardsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findUserSchoolType(
    executor: Executor = this.db,
    userId: number,
  ): Promise<string | null> {
    const [user] = await executor
      .select({ schoolType: users.schoolType })
      .from(users)
      .where(eq(users.id, userId));
    return user?.schoolType ?? null;
  }

  async listPublishedReferenceCards(executor: Executor = this.db): Promise<ReferenceCardDbRow[]> {
    return executor
      .select()
      .from(referenceCards)
      .where(
        and(isNull(referenceCards.archivedAt), sql`${referenceCards.publishedVersion} IS NOT NULL`),
      );
  }

  async findReferenceCardWithSteps(
    executor: Executor = this.db,
    refCardId: number,
  ): Promise<{ refCard: ReferenceCardDbRow; steps: ReferenceCardStepDbRow[] } | null> {
    const [refCard] = await executor
      .select()
      .from(referenceCards)
      .where(eq(referenceCards.id, refCardId));
    if (!refCard) return null;

    const steps = await executor
      .select()
      .from(referenceCardSteps)
      .where(eq(referenceCardSteps.referenceCardId, refCardId));

    return { refCard, steps };
  }

  async findTargetAdvisers(
    executor: Executor = this.db,
    target: PublicationTarget,
    referenceCardId: number,
  ): Promise<Array<{ id: number; schoolType: string | null }>> {
    const [refCard] = await executor
      .select({ audience: referenceCards.audience })
      .from(referenceCards)
      .where(eq(referenceCards.id, referenceCardId));

    const conditions = [eq(users.role, 'ADVISER'), eq(users.status, 'ACTIVE')];
    if (target.kind === 'ADVISERS') {
      return executor
        .select({ id: users.id, schoolType: users.schoolType })
        .from(users)
        .where(and(...conditions, sql`${users.id} = ANY(${target.userIds})`));
    }

    if (refCard && refCard.audience !== 'ALL') {
      conditions.push(eq(users.schoolType, refCard.audience));
    }

    return executor
      .select({ id: users.id, schoolType: users.schoolType })
      .from(users)
      .where(and(...conditions));
  }

  async findReferenceCopyForAdviser(
    executor: Executor = this.db,
    adviserId: number,
    schoolYearId: number,
    sourceCardId: number,
  ): Promise<TechnicalCardDbRow | null> {
    const [copy] = await executor
      .select()
      .from(technicalCards)
      .where(
        and(
          eq(technicalCards.adviserId, adviserId),
          eq(technicalCards.schoolYearId, schoolYearId),
          eq(technicalCards.sourceCardId, sourceCardId),
          eq(technicalCards.origin, 'REFERENCE'),
        ),
      );
    return copy ?? null;
  }

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<TechnicalCardDbRow | null> {
    const [card] = await executor
      .select()
      .from(technicalCards)
      .where(and(eq(technicalCards.id, id), eq(technicalCards.adviserId, scope.adviserId)));
    return card ?? null;
  }

  async insertCard(
    executor: Executor = this.db,
    values: typeof technicalCards.$inferInsert,
  ): Promise<TechnicalCardDbRow> {
    const [inserted] = await executor.insert(technicalCards).values(values).returning();
    return inserted!;
  }

  async updateCard(
    executor: Executor = this.db,
    id: number,
    values: Partial<typeof technicalCards.$inferInsert>,
  ): Promise<void> {
    await executor.update(technicalCards).set(values).where(eq(technicalCards.id, id));
  }

  async archiveCard(executor: Executor = this.db, id: number): Promise<void> {
    await executor
      .update(technicalCards)
      .set({ archivedAt: sql`now()` })
      .where(eq(technicalCards.id, id));
  }

  async replaceSteps(
    executor: Executor = this.db,
    technicalCardId: number,
    steps: Array<Omit<typeof technicalCardSteps.$inferInsert, 'technicalCardId'>>,
  ): Promise<void> {
    await executor
      .delete(technicalCardSteps)
      .where(eq(technicalCardSteps.technicalCardId, technicalCardId));

    if (steps.length > 0) {
      await executor.insert(technicalCardSteps).values(
        steps.map((s) => ({ ...s, technicalCardId })),
      );
    }
  }

  async hasStartedProgramItem(executor: Executor = this.db, cardId: number): Promise<boolean> {
    const [row] = await executor
      .select({ id: programItems.id })
      .from(programItems)
      .where(and(eq(programItems.technicalCardId, cardId), ne(programItems.status, 'PLANNED')))
      .limit(1);
    return row !== undefined;
  }

  async copyJoinsFromReference(
    executor: Executor,
    refCardId: number,
    technicalCardId: number,
  ): Promise<void> {
    const [auds, objs, hts, diags, ots] = await Promise.all([
      executor.select().from(referenceCardAudiences).where(eq(referenceCardAudiences.referenceCardId, refCardId)),
      executor.select().from(referenceCardObjectives).where(eq(referenceCardObjectives.referenceCardId, refCardId)),
      executor.select().from(referenceCardHumanTools).where(eq(referenceCardHumanTools.referenceCardId, refCardId)),
      executor.select().from(referenceCardDiagnoses).where(eq(referenceCardDiagnoses.referenceCardId, refCardId)),
      executor.select().from(referenceCardOfficialTexts).where(eq(referenceCardOfficialTexts.referenceCardId, refCardId)),
    ]);

    await this.setTechnicalJoins(executor, technicalCardId, {
      audienceIds: auds.map((a) => a.audienceId),
      objectiveIds: objs.map((o) => o.objectiveId),
      humanToolIds: hts.map((h) => h.humanToolId),
      diagnosisIds: diags.map((d) => d.diagnosisId),
      officialTextIds: ots.map((ot) => ot.officialTextId),
    });
  }

  async copyJoinsFromTechnical(
    executor: Executor,
    sourceCardId: number,
    targetCardId: number,
  ): Promise<void> {
    const [auds, objs, hts, diags, ots] = await Promise.all([
      executor.select().from(technicalCardAudiences).where(eq(technicalCardAudiences.technicalCardId, sourceCardId)),
      executor.select().from(technicalCardObjectives).where(eq(technicalCardObjectives.technicalCardId, sourceCardId)),
      executor.select().from(technicalCardHumanTools).where(eq(technicalCardHumanTools.technicalCardId, sourceCardId)),
      executor.select().from(technicalCardDiagnoses).where(eq(technicalCardDiagnoses.technicalCardId, sourceCardId)),
      executor.select().from(technicalCardOfficialTexts).where(eq(technicalCardOfficialTexts.technicalCardId, sourceCardId)),
    ]);

    await this.setTechnicalJoins(executor, targetCardId, {
      audienceIds: auds.map((a) => a.audienceId),
      objectiveIds: objs.map((o) => o.objectiveId),
      humanToolIds: hts.map((h) => h.humanToolId),
      diagnosisIds: diags.map((d) => d.diagnosisId),
      officialTextIds: ots.map((ot) => ot.officialTextId),
    });
  }

  async setTechnicalJoins(
    executor: Executor,
    technicalCardId: number,
    input: TechnicalCardJoinIds,
  ): Promise<void> {
    const tasks: Promise<void>[] = [];

    if (input.audienceIds !== undefined) {
      const ids = input.audienceIds;
      tasks.push(
        (async () => {
          await executor
            .delete(technicalCardAudiences)
            .where(eq(technicalCardAudiences.technicalCardId, technicalCardId));
          if (ids.length > 0) {
            await executor
              .insert(technicalCardAudiences)
              .values(ids.map((audienceId) => ({ technicalCardId, audienceId })));
          }
        })(),
      );
    }
    if (input.objectiveIds !== undefined) {
      const ids = input.objectiveIds;
      tasks.push(
        (async () => {
          await executor
            .delete(technicalCardObjectives)
            .where(eq(technicalCardObjectives.technicalCardId, technicalCardId));
          if (ids.length > 0) {
            await executor
              .insert(technicalCardObjectives)
              .values(ids.map((objectiveId) => ({ technicalCardId, objectiveId })));
          }
        })(),
      );
    }
    if (input.humanToolIds !== undefined) {
      const ids = input.humanToolIds;
      tasks.push(
        (async () => {
          await executor
            .delete(technicalCardHumanTools)
            .where(eq(technicalCardHumanTools.technicalCardId, technicalCardId));
          if (ids.length > 0) {
            await executor
              .insert(technicalCardHumanTools)
              .values(ids.map((humanToolId) => ({ technicalCardId, humanToolId })));
          }
        })(),
      );
    }
    if (input.diagnosisIds !== undefined) {
      const ids = input.diagnosisIds;
      tasks.push(
        (async () => {
          await executor
            .delete(technicalCardDiagnoses)
            .where(eq(technicalCardDiagnoses.technicalCardId, technicalCardId));
          if (ids.length > 0) {
            await executor
              .insert(technicalCardDiagnoses)
              .values(ids.map((diagnosisId) => ({ technicalCardId, diagnosisId })));
          }
        })(),
      );
    }
    if (input.officialTextIds !== undefined) {
      const ids = input.officialTextIds;
      tasks.push(
        (async () => {
          await executor
            .delete(technicalCardOfficialTexts)
            .where(eq(technicalCardOfficialTexts.technicalCardId, technicalCardId));
          if (ids.length > 0) {
            await executor
              .insert(technicalCardOfficialTexts)
              .values(ids.map((officialTextId) => ({ technicalCardId, officialTextId })));
          }
        })(),
      );
    }

    await Promise.all(tasks);
  }

  async listRows(
    executor: Executor = this.db,
    scope: OwnerScope,
    filters?: TechnicalCardListFilters,
  ): Promise<TechnicalCardRow[]> {
    const conditions = [
      eq(technicalCards.adviserId, scope.adviserId),
      eq(technicalCards.schoolYearId, scope.yearId),
      isNull(technicalCards.archivedAt),
    ];
    if (filters?.origin && filters.origin !== 'ALL') {
      conditions.push(eq(technicalCards.origin, filters.origin as never));
    }
    if (filters?.category && filters.category !== 'ALL') {
      conditions.push(eq(technicalCards.category, filters.category));
    }
    if (filters?.q?.trim()) {
      const q = `%${filters.q.trim()}%`;
      conditions.push(or(ilike(technicalCards.titleAr, q), ilike(technicalCards.category, q))!);
    }

    const cards = await executor
      .select()
      .from(technicalCards)
      .where(and(...conditions));

    if (cards.length === 0) return [];

    const cardIds = cards.map((c) => c.id);
    const refIds = Array.from(
      new Set(
        cards
          .filter((c) => c.origin === 'REFERENCE' && c.sourceCardId !== null)
          .map((c) => c.sourceCardId!),
      ),
    );

    const [stepRows, audienceRows, refRows] = await Promise.all([
      executor
        .select({ technicalCardId: technicalCardSteps.technicalCardId })
        .from(technicalCardSteps)
        .where(inArray(technicalCardSteps.technicalCardId, cardIds)),
      executor
        .select({
          technicalCardId: technicalCardAudiences.technicalCardId,
          id: audiences.id,
          nameAr: audiences.nameAr,
          archivedAt: audiences.archivedAt,
        })
        .from(technicalCardAudiences)
        .innerJoin(audiences, eq(technicalCardAudiences.audienceId, audiences.id))
        .where(inArray(technicalCardAudiences.technicalCardId, cardIds)),
      refIds.length > 0
        ? executor
            .select({ id: referenceCards.id, publishedVersion: referenceCards.publishedVersion })
            .from(referenceCards)
            .where(inArray(referenceCards.id, refIds))
        : Promise.resolve([]),
    ]);

    const stepCountByCard = new Map<number, number>();
    for (const s of stepRows) {
      stepCountByCard.set(s.technicalCardId, (stepCountByCard.get(s.technicalCardId) ?? 0) + 1);
    }

    const audiencesByCard = new Map<number, TechnicalCardRow['audiences']>();
    for (const a of audienceRows) {
      const list = audiencesByCard.get(a.technicalCardId) ?? [];
      list.push({
        id: a.id,
        nameAr: a.nameAr,
        archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
      });
      audiencesByCard.set(a.technicalCardId, list);
    }

    const publishedVersionByRef = new Map<number, number | null>(
      refRows.map((r) => [r.id, r.publishedVersion]),
    );

    const result: TechnicalCardRow[] = cards.map((card) => {
      const pubVer =
        card.origin === 'REFERENCE' && card.sourceCardId
          ? publishedVersionByRef.get(card.sourceCardId) ?? null
          : null;
      const updateAvailable = Boolean(pubVer && card.sourceVersion && pubVer > card.sourceVersion);

      return {
        id: card.id,
        titleAr: card.titleAr,
        category: card.category,
        categoryId: card.categoryId,
        origin: card.origin as TechnicalCardRow['origin'],
        timeType: card.timeType,
        isPermanent: card.isPermanent,
        runMonth: card.runMonth ?? null,
        runWeek: card.runWeek ?? null,
        isModified: card.isModified,
        updateAvailable,
        stepsCount: stepCountByCard.get(card.id) ?? 0,
        audiences: audiencesByCard.get(card.id) ?? [],
      };
    });

    const sortBy = filters?.sortBy || 'titleAr';
    const sortOrder = filters?.sortOrder || 'asc';
    result.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'category') cmp = (a.category || '').localeCompare(b.category || '');
      else if (sortBy === 'origin') cmp = (a.origin || '').localeCompare(b.origin || '');
      else if (sortBy === 'timeType') cmp = (a.timeType || '').localeCompare(b.timeType || '');
      else if (sortBy === 'stepsCount') cmp = a.stepsCount - b.stepsCount;
      else cmp = a.titleAr.localeCompare(b.titleAr);
      return sortOrder === 'desc' ? -cmp : cmp;
    });

    return result;
  }

  async findDetailById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<TechnicalCardDetail | null> {
    const card = await this.findOwnedById(executor, scope, id);
    if (!card) return null;

    const steps = await executor
      .select()
      .from(technicalCardSteps)
      .where(eq(technicalCardSteps.technicalCardId, id))
      .orderBy(technicalCardSteps.position);

    let updateAvailable = false;
    let changelog: TechnicalCardDetail['changelog'] = [];
    if (card.origin === 'REFERENCE' && card.sourceCardId) {
      const [ref] = await executor
        .select({
          publishedVersion: referenceCards.publishedVersion,
          changelog: referenceCards.changelog,
        })
        .from(referenceCards)
        .where(eq(referenceCards.id, card.sourceCardId));
      if (ref) {
        updateAvailable =
          ref.publishedVersion !== null &&
          card.sourceVersion !== null &&
          ref.publishedVersion > card.sourceVersion;
        changelog = ref.changelog;
      }
    }

    return this.toDetailDto(executor, card, steps, updateAvailable, changelog);
  }

  private async toDetailDto(
    executor: Executor,
    card: TechnicalCardDbRow,
    steps: TechnicalCardStepDbRow[],
    updateAvailable: boolean,
    changelog: TechnicalCardDetail['changelog'],
  ): Promise<TechnicalCardDetail> {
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
          .from(technicalCardAudiences)
          .innerJoin(audiences, eq(technicalCardAudiences.audienceId, audiences.id))
          .where(eq(technicalCardAudiences.technicalCardId, card.id)),
        executor
          .select({
            id: generalObjectives.id,
            contentAr: generalObjectives.contentAr,
            archivedAt: generalObjectives.archivedAt,
          })
          .from(technicalCardObjectives)
          .innerJoin(generalObjectives, eq(technicalCardObjectives.objectiveId, generalObjectives.id))
          .where(eq(technicalCardObjectives.technicalCardId, card.id)),
        executor
          .select({
            id: humanTools.id,
            firstName: humanTools.firstName,
            lastName: humanTools.lastName,
            address: humanTools.address,
            archivedAt: humanTools.archivedAt,
          })
          .from(technicalCardHumanTools)
          .innerJoin(humanTools, eq(technicalCardHumanTools.humanToolId, humanTools.id))
          .where(eq(technicalCardHumanTools.technicalCardId, card.id)),
        executor
          .select({
            id: diagnoses.id,
            titleAr: diagnoses.titleAr,
            categoryAr: diagnoses.categoryAr,
            archivedAt: diagnoses.archivedAt,
          })
          .from(technicalCardDiagnoses)
          .innerJoin(diagnoses, eq(technicalCardDiagnoses.diagnosisId, diagnoses.id))
          .where(eq(technicalCardDiagnoses.technicalCardId, card.id)),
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
          .from(technicalCardOfficialTexts)
          .innerJoin(officialTexts, eq(technicalCardOfficialTexts.officialTextId, officialTexts.id))
          .where(eq(technicalCardOfficialTexts.technicalCardId, card.id)),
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
      updateAvailable,
      changelog,
      id: card.id,
      adviserId: card.adviserId,
      schoolYearId: card.schoolYearId,
      sourceCardId: card.sourceCardId,
      sourceVersion: card.sourceVersion,
      isModified: card.isModified,
      origin: card.origin as TechnicalCardDetail['origin'],
      titleAr: card.titleAr,
      category: card.category,
      categoryId: card.categoryId,
      categoryLookup,
      timeType: card.timeType,
      isPermanent: card.isPermanent,
      materielToots: card.materielToots,
      feedback: card.feedback,
      image: card.image,
      runMonth: card.runMonth ?? null,
      runWeek: card.runWeek ?? null,
      plannedStart: card.plannedStart,
      plannedEnd: card.plannedEnd,
      steps: steps.map(
        (s): TechnicalCardStepDto => ({
          id: s.id,
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind as TechnicalCardStepDto['kind'],
          target: s.target,
          dependsOnPositions: s.dependsOnPositions as number[],
          origin: (s.origin ?? 'REFERENCE') as 'REFERENCE' | 'OWN',
        }),
      ),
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
