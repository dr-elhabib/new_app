import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type CardChangelogEntry,
  checkStepDependencies,
  type CreateCardInput,
  ErrorCode,
  type PublicationTarget,
  type PublishReport,
  type ReferenceCardDto,
  type UpdateCardInput,
} from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { AppEvents } from '../common/events.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  auditLog,
  cardPublications,
  referenceCards,
  referenceCardSteps,
} from '../db/schema/index';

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

  async list(filters?: { audience?: string; category?: string }): Promise<ReferenceCardDto[]> {
    const conditions = [isNull(referenceCards.archivedAt)];
    if (filters?.audience) {
      conditions.push(eq(referenceCards.audience, filters.audience as never));
    }
    if (filters?.category) {
      conditions.push(eq(referenceCards.category, filters.category));
    }

    const cards = await this.db
      .select()
      .from(referenceCards)
      .where(and(...conditions))
      .orderBy(referenceCards.id);

    if (cards.length === 0) return [];

    const result: ReferenceCardDto[] = [];
    for (const card of cards) {
      const steps = await this.db
        .select()
        .from(referenceCardSteps)
        .where(eq(referenceCardSteps.referenceCardId, card.id))
        .orderBy(referenceCardSteps.position);

      result.push(this.toDto(card, steps));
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

    return this.toDto(card, steps);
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

    return await this.db.transaction(async (tx) => {
      const [card] = await tx
        .insert(referenceCards)
        .values({
          code: input.code,
          titleAr: input.titleAr,
          category: input.category,
          audience: input.audience,
          isPermanent: input.isPermanent ?? false,
          defaultStartOffsetDays: input.defaultStartOffsetDays ?? 0,
          defaultDurationDays: input.defaultDurationDays ?? 7,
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

      await tx.insert(auditLog).values({
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_CREATED',
        targetType: 'REFERENCE_CARD',
        targetId: String(card.id),
      });

      return this.toDto(card, insertedSteps);
    });
  }

  async update(id: number, input: UpdateCardInput, actorUserId?: number): Promise<ReferenceCardDto> {
    const depCheck = checkStepDependencies(input.steps);
    if (!depCheck.ok) {
      throw new AppError(
        depCheck.code === 'STEP_CYCLE' ? ErrorCode.STEP_CYCLE : ErrorCode.STEP_UNKNOWN_DEPENDENCY,
        { details: { position: depCheck.position } },
      );
    }

    return await this.db.transaction(async (tx) => {
      const [card] = await tx
        .select()
        .from(referenceCards)
        .where(and(eq(referenceCards.id, id), isNull(referenceCards.archivedAt)));

      if (!card) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      // Any edit after a publish bumps version to publishedVersion + 1 once
      let newVersion = card.version;
      if (card.publishedVersion !== null) {
        newVersion = card.publishedVersion + 1;
      }

      const [updated] = await tx
        .update(referenceCards)
        .set({
          titleAr: input.titleAr,
          category: input.category,
          audience: input.audience,
          isPermanent: input.isPermanent ?? card.isPermanent,
          defaultStartOffsetDays: input.defaultStartOffsetDays ?? card.defaultStartOffsetDays,
          defaultDurationDays: input.defaultDurationDays ?? card.defaultDurationDays,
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

      await tx.insert(auditLog).values({
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_UPDATED',
        targetType: 'REFERENCE_CARD',
        targetId: String(id),
      });

      return this.toDto(updated!, insertedSteps);
    });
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

  private toDto(
    card: typeof referenceCards.$inferSelect,
    steps: Array<typeof referenceCardSteps.$inferSelect>,
  ): ReferenceCardDto {
    return {
      id: card.id,
      code: card.code,
      titleAr: card.titleAr,
      category: card.category,
      audience: card.audience as never,
      timeType: card.timeType,
      isPermanent: card.isPermanent,
      defaultStartOffsetDays: card.defaultStartOffsetDays,
      defaultDurationDays: card.defaultDurationDays,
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
    };
  }
}
