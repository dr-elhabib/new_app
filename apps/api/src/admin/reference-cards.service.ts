import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type AudienceDto,
  type CardChangelogEntry,
  type CardDiagnosisDto,
  type CreateCardInput,
  ErrorCode,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextDto,
  type PublicationTarget,
  type PublishReport,
  type ReferenceCardDto,
  SchoolType,
  type SchoolTypeOrAll,
  type SubObjectiveDto,
  type TcCategoryDto,
  type UpdateCardInput,
} from '@oriachad/shared';
import { and, asc, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import type { Database } from '../db/client';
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
import { AppEvents } from '../common/events.service';
import { checkStepDependencies } from '@oriachad/shared';

export const CARD_DISTRIBUTOR = 'CARD_DISTRIBUTOR';

export interface CardDistributor {
  distribute(
    referenceCardId: number,
    version: number,
    target: PublicationTarget,
  ): Promise<PublishReport>;
}

@Injectable()
export class ReferenceCardsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(CARD_DISTRIBUTOR) private readonly distributor: CardDistributor,
    private readonly events: AppEvents,
  ) {}

  async list(filters?: {
    audience?: string;
    category?: string;
    q?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<ReferenceCardDto[]> {
    const conditions = [isNull(referenceCards.archivedAt)];
    if (filters?.audience) {
      conditions.push(eq(referenceCards.audience, filters.audience as never));
    }
    if (filters?.category) {
      conditions.push(eq(referenceCards.category, filters.category));
    }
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
    if (filters?.sortBy === 'titleAr') {
      orderClause = [sortOrderFn(referenceCards.titleAr)];
    } else if (filters?.sortBy === 'code') {
      orderClause = [sortOrderFn(referenceCards.code)];
    } else if (filters?.sortBy === 'category') {
      orderClause = [sortOrderFn(referenceCards.category)];
    } else if (filters?.sortBy === 'version') {
      orderClause = [sortOrderFn(referenceCards.version)];
    } else if (filters?.sortBy === 'id') {
      orderClause = [sortOrderFn(referenceCards.id)];
    }

    const cards = await this.db
      .select()
      .from(referenceCards)
      .where(and(...conditions))
      .orderBy(...orderClause);

    if (cards.length === 0) return [];

    const result: ReferenceCardDto[] = [];
    for (const card of cards) {
      const steps = await this.db
        .select()
        .from(referenceCardSteps)
        .where(eq(referenceCardSteps.referenceCardId, card.id))
        .orderBy(referenceCardSteps.position);

      result.push(await this.toDto(card, steps));
    }

    return result;
  }

  async getById(id: number): Promise<ReferenceCardDto> {
    const [card] = await this.db
      .select()
      .from(referenceCards)
      .where(and(eq(referenceCards.id, id), isNull(referenceCards.archivedAt)));

    if (!card) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const steps = await this.db
      .select()
      .from(referenceCardSteps)
      .where(eq(referenceCardSteps.referenceCardId, card.id))
      .orderBy(referenceCardSteps.position);

    return await this.toDto(card, steps);
  }

  async create(input: CreateCardInput, actorUserId?: number): Promise<ReferenceCardDto> {
    // Validate step dependencies
    const depCheck = checkStepDependencies(input.steps);
    if (!depCheck.ok) {
      throw new AppError(
        depCheck.code === 'STEP_CYCLE' ? ErrorCode.STEP_CYCLE : ErrorCode.STEP_UNKNOWN_DEPENDENCY,
        { details: { position: depCheck.position } },
      );
    }

    const code =
      input.code?.trim() ||
      (await this.generateNextCode({
        categoryId: input.categoryId,
        category: input.category,
        audience: input.audience,
      }));

    const result = await this.db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(referenceCards)
        .where(and(eq(referenceCards.code, code), isNull(referenceCards.archivedAt)));
      if (existing) {
        throw new AppError(ErrorCode.CONFLICT, { details: { code } });
      }

      const timeType = input.timeType ?? (input.isPermanent ? 'PERMANENT' : 'TEMPORARY');
      const isPermanent = timeType === 'PERMANENT' || !!input.isPermanent;
      const [card] = await tx
        .insert(referenceCards)
        .values({
          code,
          titleAr: input.titleAr,
          category: input.category ?? '',
          categoryId: input.categoryId ?? null,
          audience: input.audience,
          timeType,
          isPermanent,
          materielToots: input.materielToots ?? null,
          feedback: input.feedback ?? null,
          image: input.image ?? null,
          runMonth: input.runMonth ?? null,
          runWeek: input.runWeek ?? null,
          version: 1,
          publishedVersion: null,
          changelog: [],
        })
        .returning();

      if (!card) {
        throw new AppError(ErrorCode.CONFLICT);
      }

      let insertedSteps: Array<typeof referenceCardSteps.$inferSelect> = [];
      if (input.steps.length > 0) {
        insertedSteps = await tx
          .insert(referenceCardSteps)
          .values(
            input.steps.map((s) => ({
              referenceCardId: card.id,
              position: s.position,
              titleAr: s.titleAr,
              kind: s.kind,
              target: s.target ?? null,
              dependsOnPositions: s.dependsOnPositions ?? [],
            })),
          )
          .returning();
      }

      if (input.audienceIds && input.audienceIds.length > 0) {
        await tx.insert(referenceCardAudiences).values(
          input.audienceIds.map((audienceId) => ({
            referenceCardId: card.id,
            audienceId,
          })),
        );
      }
      if (input.objectiveIds && input.objectiveIds.length > 0) {
        await tx.insert(referenceCardObjectives).values(
          input.objectiveIds.map((objectiveId) => ({
            referenceCardId: card.id,
            objectiveId,
          })),
        );
      }
      if (input.humanToolIds && input.humanToolIds.length > 0) {
        await tx.insert(referenceCardHumanTools).values(
          input.humanToolIds.map((humanToolId) => ({
            referenceCardId: card.id,
            humanToolId,
          })),
        );
      }
      if (input.diagnosisIds && input.diagnosisIds.length > 0) {
        await tx.insert(referenceCardDiagnoses).values(
          input.diagnosisIds.map((diagnosisId) => ({
            referenceCardId: card.id,
            diagnosisId,
          })),
        );
      }
      if (input.officialTextIds && input.officialTextIds.length > 0) {
        await tx.insert(referenceCardOfficialTexts).values(
          input.officialTextIds.map((officialTextId) => ({
            referenceCardId: card.id,
            officialTextId,
          })),
        );
      }

      await tx.insert(auditLog).values({
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_CREATED',
        targetType: 'REFERENCE_CARD',
        targetId: String(card.id),
      });

      return { card, insertedSteps };
    });

    return await this.toDto(result.card, result.insertedSteps);
  }

  async update(id: number, input: UpdateCardInput, actorUserId?: number): Promise<ReferenceCardDto> {
    const depCheck = checkStepDependencies(input.steps);
    if (!depCheck.ok) {
      throw new AppError(
        depCheck.code === 'STEP_CYCLE' ? ErrorCode.STEP_CYCLE : ErrorCode.STEP_UNKNOWN_DEPENDENCY,
        { details: { position: depCheck.position } },
      );
    }

    const result = await this.db.transaction(async (tx) => {
      const [card] = await tx
        .select()
        .from(referenceCards)
        .where(and(eq(referenceCards.id, id), isNull(referenceCards.archivedAt)));

      if (!card) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      if (input.code && input.code !== card.code) {
        const [existing] = await tx
          .select()
          .from(referenceCards)
          .where(and(eq(referenceCards.code, input.code), isNull(referenceCards.archivedAt)));
        if (existing) {
          throw new AppError(ErrorCode.CONFLICT, { details: { code: input.code } });
        }
      }

      // Any edit after a publish bumps version to publishedVersion + 1 once
      let newVersion = card.version;
      if (card.publishedVersion !== null) {
        newVersion = card.publishedVersion + 1;
      }

      const timeType = input.timeType ?? card.timeType;
      const isPermanent = timeType === 'PERMANENT' || !!input.isPermanent;

      const [updated] = await tx
        .update(referenceCards)
        .set({
          ...(input.code !== undefined ? { code: input.code } : {}),
          titleAr: input.titleAr,
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          audience: input.audience,
          timeType,
          isPermanent,
          ...(input.materielToots !== undefined ? { materielToots: input.materielToots } : {}),
          ...(input.feedback !== undefined ? { feedback: input.feedback } : {}),
          ...(input.image !== undefined ? { image: input.image } : {}),
          runMonth: input.runMonth !== undefined ? input.runMonth : card.runMonth,
          runWeek: input.runWeek !== undefined ? input.runWeek : card.runWeek,
          version: newVersion,
          updatedAt: new Date(),
        })
        .where(eq(referenceCards.id, id))
        .returning();

      // Replace steps
      await tx
        .delete(referenceCardSteps)
        .where(eq(referenceCardSteps.referenceCardId, id));

      let insertedSteps: Array<typeof referenceCardSteps.$inferSelect> = [];
      if (input.steps.length > 0) {
        insertedSteps = await tx
          .insert(referenceCardSteps)
          .values(
            input.steps.map((s) => ({
              referenceCardId: id,
              position: s.position,
              titleAr: s.titleAr,
              kind: s.kind,
              target: s.target ?? null,
              dependsOnPositions: s.dependsOnPositions ?? [],
            })),
          )
          .returning();
      }

      if (input.audienceIds !== undefined) {
        await tx.delete(referenceCardAudiences).where(eq(referenceCardAudiences.referenceCardId, id));
        if (input.audienceIds.length > 0) {
          await tx.insert(referenceCardAudiences).values(
            input.audienceIds.map((audienceId) => ({
              referenceCardId: id,
              audienceId,
            })),
          );
        }
      }
      if (input.objectiveIds !== undefined) {
        await tx.delete(referenceCardObjectives).where(eq(referenceCardObjectives.referenceCardId, id));
        if (input.objectiveIds.length > 0) {
          await tx.insert(referenceCardObjectives).values(
            input.objectiveIds.map((objectiveId) => ({
              referenceCardId: id,
              objectiveId,
            })),
          );
        }
      }
      if (input.humanToolIds !== undefined) {
        await tx.delete(referenceCardHumanTools).where(eq(referenceCardHumanTools.referenceCardId, id));
        if (input.humanToolIds.length > 0) {
          await tx.insert(referenceCardHumanTools).values(
            input.humanToolIds.map((humanToolId) => ({
              referenceCardId: id,
              humanToolId,
            })),
          );
        }
      }
      if (input.diagnosisIds !== undefined) {
        await tx.delete(referenceCardDiagnoses).where(eq(referenceCardDiagnoses.referenceCardId, id));
        if (input.diagnosisIds.length > 0) {
          await tx.insert(referenceCardDiagnoses).values(
            input.diagnosisIds.map((diagnosisId) => ({
              referenceCardId: id,
              diagnosisId,
            })),
          );
        }
      }
      if (input.officialTextIds !== undefined) {
        await tx.delete(referenceCardOfficialTexts).where(eq(referenceCardOfficialTexts.referenceCardId, id));
        if (input.officialTextIds.length > 0) {
          await tx.insert(referenceCardOfficialTexts).values(
            input.officialTextIds.map((officialTextId) => ({
              referenceCardId: id,
              officialTextId,
            })),
          );
        }
      }

      await tx.insert(auditLog).values({
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_UPDATED',
        targetType: 'REFERENCE_CARD',
        targetId: String(id),
      });

      return { updated, insertedSteps };
    });

    return await this.toDto(result.updated!, result.insertedSteps);
  }

  async setCardAudiences(cardId: number, ids: number[]): Promise<ReferenceCardDto> {
    await this.ensureCardExists(cardId);
    await this.db.transaction(async (tx) => {
      await tx.delete(referenceCardAudiences).where(eq(referenceCardAudiences.referenceCardId, cardId));
      if (ids.length > 0) {
        await tx.insert(referenceCardAudiences).values(
          ids.map((audienceId) => ({ referenceCardId: cardId, audienceId })),
        );
      }
    });
    return this.getById(cardId);
  }

  async setCardObjectives(cardId: number, ids: number[]): Promise<ReferenceCardDto> {
    await this.ensureCardExists(cardId);
    await this.db.transaction(async (tx) => {
      await tx.delete(referenceCardObjectives).where(eq(referenceCardObjectives.referenceCardId, cardId));
      if (ids.length > 0) {
        await tx.insert(referenceCardObjectives).values(
          ids.map((objectiveId) => ({ referenceCardId: cardId, objectiveId })),
        );
      }
    });
    return this.getById(cardId);
  }

  async setCardHumanTools(cardId: number, ids: number[]): Promise<ReferenceCardDto> {
    await this.ensureCardExists(cardId);
    await this.db.transaction(async (tx) => {
      await tx.delete(referenceCardHumanTools).where(eq(referenceCardHumanTools.referenceCardId, cardId));
      if (ids.length > 0) {
        await tx.insert(referenceCardHumanTools).values(
          ids.map((humanToolId) => ({ referenceCardId: cardId, humanToolId })),
        );
      }
    });
    return this.getById(cardId);
  }

  async setCardDiagnoses(cardId: number, ids: number[]): Promise<ReferenceCardDto> {
    await this.ensureCardExists(cardId);
    await this.db.transaction(async (tx) => {
      await tx.delete(referenceCardDiagnoses).where(eq(referenceCardDiagnoses.referenceCardId, cardId));
      if (ids.length > 0) {
        await tx.insert(referenceCardDiagnoses).values(
          ids.map((diagnosisId) => ({ referenceCardId: cardId, diagnosisId })),
        );
      }
    });
    return this.getById(cardId);
  }

  async setCardOfficialTexts(cardId: number, ids: number[]): Promise<ReferenceCardDto> {
    await this.ensureCardExists(cardId);
    await this.db.transaction(async (tx) => {
      await tx.delete(referenceCardOfficialTexts).where(eq(referenceCardOfficialTexts.referenceCardId, cardId));
      if (ids.length > 0) {
        await tx.insert(referenceCardOfficialTexts).values(
          ids.map((officialTextId) => ({ referenceCardId: cardId, officialTextId })),
        );
      }
    });
    return this.getById(cardId);
  }

  private async ensureCardExists(cardId: number): Promise<void> {
    const [card] = await this.db
      .select({ id: referenceCards.id })
      .from(referenceCards)
      .where(and(eq(referenceCards.id, cardId), isNull(referenceCards.archivedAt)));
    if (!card) throw new AppError(ErrorCode.NOT_FOUND);
  }

  async archive(id: number, actorUserId?: number): Promise<void> {
    const [card] = await this.db
      .select({ id: referenceCards.id })
      .from(referenceCards)
      .where(and(eq(referenceCards.id, id), isNull(referenceCards.archivedAt)));

    if (!card) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.db
      .update(referenceCards)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(referenceCards.id, id));

    await this.db.insert(auditLog).values({
      actorUserId: actorUserId ?? null,
      action: 'REFERENCE_CARD_ARCHIVED',
      targetType: 'REFERENCE_CARD',
      targetId: String(id),
    });
  }

  async publish(
    id: number,
    noteAr: string,
    target: PublicationTarget,
    actorUserId?: number,
  ): Promise<PublishReport> {
    const [card] = await this.db
      .select()
      .from(referenceCards)
      .where(and(eq(referenceCards.id, id), isNull(referenceCards.archivedAt)));

    if (!card) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const report = await this.distributor.distribute(card.id, card.version, target);

    const changelogEntry: CardChangelogEntry = {
      version: card.version,
      noteAr,
      at: new Date().toISOString(),
    };
    const changelog = [...(card.changelog ?? []), changelogEntry];

    await this.db.transaction(async (tx) => {
      await tx
        .update(referenceCards)
        .set({
          publishedVersion: card.version,
          changelog,
          updatedAt: new Date(),
        })
        .where(eq(referenceCards.id, id));

      await tx.insert(cardPublications).values({
        referenceCardId: card.id,
        version: card.version,
        target,
        publishedByUserId: actorUserId ?? null,
        report,
      });

      await tx.insert(auditLog).values({
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_PUBLISHED',
        targetType: 'REFERENCE_CARD',
        targetId: String(card.id),
        meta: JSON.stringify({ version: card.version, target }),
      });
    });

    this.events.emit('reference-card.published', {
      referenceCardId: card.id,
      version: card.version,
      target,
    });

    return report;
  }

  private async toDto(
    card: typeof referenceCards.$inferSelect,
    steps: Array<typeof referenceCardSteps.$inferSelect>,
    executor: any = this.db,
  ): Promise<ReferenceCardDto> {
    const [
      categoryRow,
      audienceRows,
      objectiveRows,
      humanToolRows,
      diagnosisRows,
      officialTextRows,
    ] = await Promise.all([
      card.categoryId
        ? executor
            .select()
            .from(tcCategories)
            .where(eq(tcCategories.id, card.categoryId))
            .then((r: any[]) => r[0] ?? null)
        : null,
      executor
        .select({
          id: audiences.id,
          nameAr: audiences.nameAr,
          archivedAt: audiences.archivedAt,
        })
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
          archivedAt: officialTexts.archivedAt,
        })
        .from(referenceCardOfficialTexts)
        .innerJoin(officialTexts, eq(referenceCardOfficialTexts.officialTextId, officialTexts.id))
        .where(eq(referenceCardOfficialTexts.referenceCardId, card.id)),
    ]);

    const objIds = objectiveRows.map((o: any) => o.id);
    const subRows =
      objIds.length > 0
        ? await executor
            .select()
            .from(subObjectives)
            .where(
              and(inArray(subObjectives.objectiveId, objIds), isNull(subObjectives.archivedAt)),
            )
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
      audiences: audienceRows.map((a: any) => ({
        id: a.id,
        nameAr: a.nameAr,
        archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
      })),
      objectives: objectiveRows.map((o: any) => ({
        id: o.id,
        contentAr: o.contentAr,
        archivedAt: o.archivedAt ? o.archivedAt.toISOString() : null,
        subObjectives: subMap.get(o.id) ?? [],
      })),
      humanTools: humanToolRows.map((h: any) => ({
        id: h.id,
        firstName: h.firstName,
        lastName: h.lastName,
        address: h.address,
        archivedAt: h.archivedAt ? h.archivedAt.toISOString() : null,
      })),
      diagnoses: diagnosisRows.map((d: any) => ({
        id: d.id,
        titleAr: d.titleAr,
        categoryAr: d.categoryAr,
        archivedAt: d.archivedAt ? d.archivedAt.toISOString() : null,
      })),
      officialTexts: officialTextRows.map((ot: any) => ({
        id: ot.id,
        number: ot.number,
        titleAr: ot.titleAr,
        date: ot.date,
        categoryId: ot.categoryId,
        archivedAt: ot.archivedAt ? ot.archivedAt.toISOString() : null,
      })),
    };
  }

  async generateNextCode(options?: {
    categoryId?: number;
    category?: string;
    audience?: SchoolTypeOrAll;
  }): Promise<string> {
    let catCode = 'TCE';
    if (options?.categoryId) {
      const [cat] = await this.db
        .select()
        .from(tcCategories)
        .where(eq(tcCategories.id, options.categoryId));
      if (cat?.code) {
        catCode = cat.code;
      } else if (cat?.nameAr) {
        catCode = this.resolveCategoryCodeFromName(cat.nameAr);
      }
    } else if (options?.category) {
      catCode = this.resolveCategoryCodeFromName(options.category);
    }

    const catUpper = catCode.trim().toUpperCase();
    const catPrefix = catUpper.startsWith('TC') ? catUpper : `TC${catUpper}`;

    let audLetter = 'S';
    if (options?.audience === SchoolType.PRIMARY) audLetter = 'P';
    else if (options?.audience === SchoolType.MIDDLE) audLetter = 'M';
    else if (options?.audience === SchoolType.SECONDARY) audLetter = 'S';
    else if (options?.audience === 'ALL') audLetter = 'A';

    const prefix = `${catPrefix}${audLetter}`;

    const matching = await this.db
      .select({ code: referenceCards.code })
      .from(referenceCards)
      .where(
        and(
          isNull(referenceCards.archivedAt),
          ilike(referenceCards.code, `${prefix}-%`),
        ),
      );

    let maxNum = 0;
    const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
    for (const row of matching) {
      const match = row.code.match(re);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    const nextNum = maxNum + 1;
    return `${prefix}-${String(nextNum).padStart(3, '0')}`;
  }

  private resolveCategoryCodeFromName(name: string): string {
    const trimmed = (name || '').trim();
    if (trimmed.includes('تقييم') || trimmed.toUpperCase().includes('EVAL')) return 'TCE';
    if (trimmed.includes('توجيه') || trimmed.toUpperCase().includes('ORIENT')) return 'TC0';
    if (trimmed.includes('إعلام') || trimmed.includes('اعلام') || trimmed.toUpperCase().includes('INFO')) return 'TCI';
    if (trimmed.includes('إرشاد') || trimmed.includes('ارشاد') || trimmed.includes('متابعة') || trimmed.toUpperCase().includes('GUID')) return 'TCG';
    if (trimmed.includes('توثيق') || trimmed.toUpperCase().includes('REPORT') || trimmed.toUpperCase().includes('PRINT')) return 'TCP';
    if (trimmed.includes('دراسات') || trimmed.toUpperCase().includes('ETUDE')) return 'TCT';
    if (trimmed.includes('تسجيل') || trimmed.toUpperCase().includes('RECORD')) return 'TCR';
    if (trimmed.includes('نشاطات') || trimmed.toUpperCase().includes('DIVERS')) return 'TCD';
    return 'TCE';
  }
}
