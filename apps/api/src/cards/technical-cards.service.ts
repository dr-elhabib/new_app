import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import {
  AppError,
  checkStepDependencies,
  type CreateTechnicalCardInput,
  ErrorCode,
  type PublishReport,
  type PublicationTarget,
  type TechnicalCardDetail,
  type TechnicalCardRow,
  type TechnicalCardStepDto,
  type UpdateTechnicalCardInput,
} from '@oriachad/shared';
import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  programItems,
  referenceCards,
  referenceCardSteps,
  technicalCards,
  technicalCardSteps,
  users,
} from '../db/schema/index';
import type { OwnerScope } from '../access/scope';
import { SchoolYearService } from '../access/school-year.service';
import { AppEvents } from '../common/events.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { CardDistributor } from '../admin/reference-cards.service';

@Injectable()
export class TechnicalCardsService implements CardDistributor, OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly events: AppEvents,
    private readonly notifications: NotificationsService,
    private readonly schoolYearService: SchoolYearService,
  ) {}

  onModuleInit() {
    this.events.on('member.activated', (data: { userId: number }) =>
      this.onMemberActivated(data.userId),
    );
  }

  private async onMemberActivated(userId: number): Promise<void> {
    const [user] = await this.db
      .select({ schoolType: users.schoolType, id: users.id })
      .from(users)
      .where(eq(users.id, userId));
    if (!user?.schoolType) return;

    const published = await this.db
      .select()
      .from(referenceCards)
      .where(
        and(isNull(referenceCards.archivedAt), sql`${referenceCards.publishedVersion} IS NOT NULL`),
      );

    const yearId = await this.currentYearId();
    if (!yearId) return;

    for (const card of published) {
      if (card.audience !== 'ALL' && card.audience !== user.schoolType) continue;
      await this.copyReferenceCard(userId, yearId, card.id, card.publishedVersion!);
    }
  }

  private async currentYearId(): Promise<number | null> {
    return this.schoolYearService.currentYearId();
  }

  async distribute(
    referenceCardId: number,
    version: number,
    target: PublicationTarget,
  ): Promise<PublishReport> {
    const report: PublishReport = { copied: 0, notified: 0, skipped: 0 };
    const yearId = await this.currentYearId();
    if (!yearId) return report;

    const advisers = await this.getTargetAdvisers(target, referenceCardId);

    for (const adviser of advisers) {
      const existing = await this.db
        .select()
        .from(technicalCards)
        .where(
          and(
            eq(technicalCards.adviserId, adviser.id),
            eq(technicalCards.schoolYearId, yearId),
            eq(technicalCards.sourceCardId, referenceCardId),
            eq(technicalCards.origin, 'REFERENCE'),
          ),
        );

      if (existing.length === 0) {
        await this.copyReferenceCard(adviser.id, yearId, referenceCardId, version);
        report.copied++;
      } else {
        const copy = existing[0]!;
        if (!copy.isModified) {
          await this.replaceWithReference(copy.id, referenceCardId, version);
          report.copied++;
        } else {
          await this.notifications.notify(adviser.id, 'CARD_UPDATE_AVAILABLE', {
            referenceCardId,
            version,
          });
          report.notified++;
        }
      }
    }

    return report;
  }

  private async getTargetAdvisers(
    target: PublicationTarget,
    referenceCardId: number,
  ): Promise<Array<{ id: number; schoolType: string | null }>> {
    const [refCard] = await this.db
      .select({ audience: referenceCards.audience })
      .from(referenceCards)
      .where(eq(referenceCards.id, referenceCardId));

    const conditions = [
      eq(users.role, 'ADVISER'),
      eq(users.status, 'ACTIVE'),
    ];

    if (target.kind === 'ADVISERS') {
      return this.db
        .select({ id: users.id, schoolType: users.schoolType })
        .from(users)
        .where(and(...conditions, sql`${users.id} = ANY(${target.userIds})`));
    }

    if (refCard && refCard.audience !== 'ALL') {
      conditions.push(eq(users.schoolType, refCard.audience));
    }

    return this.db
      .select({ id: users.id, schoolType: users.schoolType })
      .from(users)
      .where(and(...conditions));
  }

  private async copyReferenceCard(
    adviserId: number,
    yearId: number,
    refCardId: number,
    version: number,
  ): Promise<number> {
    const [refCard] = await this.db
      .select()
      .from(referenceCards)
      .where(eq(referenceCards.id, refCardId));
    if (!refCard) return 0;

    const steps = await this.db
      .select()
      .from(referenceCardSteps)
      .where(eq(referenceCardSteps.referenceCardId, refCardId));

    const [inserted] = await this.db
      .insert(technicalCards)
      .values({
        adviserId,
        schoolYearId: yearId,
        sourceCardId: refCardId,
        sourceVersion: version,
        isModified: false,
        origin: 'REFERENCE',
        titleAr: refCard.titleAr,
        category: refCard.category,
        isPermanent: refCard.isPermanent,
      })
      .returning();

    if (inserted && steps.length > 0) {
      await this.db.insert(technicalCardSteps).values(
        steps.map((s) => ({
          technicalCardId: inserted.id,
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'REFERENCE' as const,
        })),
      );
    }

    return inserted?.id ?? 0;
  }

  private async replaceWithReference(
    technicalCardId: number,
    refCardId: number,
    version: number,
  ): Promise<void> {
    const [refCard] = await this.db
      .select()
      .from(referenceCards)
      .where(eq(referenceCards.id, refCardId));
    if (!refCard) return;

    const steps = await this.db
      .select()
      .from(referenceCardSteps)
      .where(eq(referenceCardSteps.referenceCardId, refCardId));

    await this.db
      .update(technicalCards)
      .set({
        sourceVersion: version,
        isModified: false,
        titleAr: refCard.titleAr,
        category: refCard.category,
        isPermanent: refCard.isPermanent,
      })
      .where(eq(technicalCards.id, technicalCardId));

    await this.db
      .delete(technicalCardSteps)
      .where(eq(technicalCardSteps.technicalCardId, technicalCardId));

    if (steps.length > 0) {
      await this.db.insert(technicalCardSteps).values(
        steps.map((s) => ({
          technicalCardId,
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'REFERENCE' as const,
        })),
      );
    }
  }

  async list(scope: OwnerScope): Promise<TechnicalCardRow[]> {
    const cards = await this.db
      .select()
      .from(technicalCards)
      .where(
        and(
          eq(technicalCards.adviserId, scope.adviserId),
          eq(technicalCards.schoolYearId, scope.yearId),
          isNull(technicalCards.archivedAt),
        ),
      );

    const result: TechnicalCardRow[] = [];
    for (const card of cards) {
      const steps = await this.db
        .select({ id: technicalCardSteps.id })
        .from(technicalCardSteps)
        .where(eq(technicalCardSteps.technicalCardId, card.id));

      let updateAvailable = false;
      if (card.origin === 'REFERENCE' && card.sourceCardId) {
        const [ref] = await this.db
          .select({ publishedVersion: referenceCards.publishedVersion })
          .from(referenceCards)
          .where(eq(referenceCards.id, card.sourceCardId));
        if (ref?.publishedVersion && card.sourceVersion && ref.publishedVersion > card.sourceVersion) {
          updateAvailable = true;
        }
      }

      result.push({
        id: card.id,
        titleAr: card.titleAr,
        category: card.category,
        origin: card.origin as TechnicalCardRow['origin'],
        isModified: card.isModified,
        updateAvailable,
        stepsCount: steps.length,
      });
    }

    return result;
  }

  async getById(scope: OwnerScope, id: number): Promise<TechnicalCardDetail> {
    const [card] = await this.db
      .select()
      .from(technicalCards)
      .where(
        and(
          eq(technicalCards.id, id),
          eq(technicalCards.adviserId, scope.adviserId),
        ),
      );
    if (!card) throw new AppError(ErrorCode.NOT_FOUND);

    const steps = await this.db
      .select()
      .from(technicalCardSteps)
      .where(eq(technicalCardSteps.technicalCardId, id))
      .orderBy(technicalCardSteps.position);

    let updateAvailable = false;
    let changelog: TechnicalCardDetail['changelog'] = [];
    if (card.origin === 'REFERENCE' && card.sourceCardId) {
      const [ref] = await this.db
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
      timeType: card.timeType,
      isPermanent: card.isPermanent,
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
    };
  }

  async create(
    scope: OwnerScope,
    input: CreateTechnicalCardInput,
  ): Promise<TechnicalCardDetail> {
    checkStepDependencies(input.steps);

    const [inserted] = await this.db
      .insert(technicalCards)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        origin: 'OWN',
        titleAr: input.titleAr,
        category: input.category,
        isPermanent: input.isPermanent,
        plannedStart: input.plannedStart ?? null,
        plannedEnd: input.plannedEnd ?? null,
      })
      .returning();

    if (inserted && input.steps.length > 0) {
      await this.db.insert(technicalCardSteps).values(
        input.steps.map((s) => ({
          technicalCardId: inserted.id,
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target ?? null,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'OWN' as const,
        })),
      );
    }

    return this.getById(scope, inserted!.id);
  }

  async update(
    scope: OwnerScope,
    id: number,
    input: UpdateTechnicalCardInput,
  ): Promise<TechnicalCardDetail> {
    const card = await this.getById(scope, id);

    checkStepDependencies(input.steps);

    const isModified = card.origin === 'REFERENCE' ? true : card.isModified;

    await this.db
      .update(technicalCards)
      .set({
        titleAr: input.titleAr,
        isModified,
        plannedStart: input.plannedStart ?? card.plannedStart,
        plannedEnd: input.plannedEnd ?? card.plannedEnd,
      })
      .where(eq(technicalCards.id, id));

    await this.db
      .delete(technicalCardSteps)
      .where(eq(technicalCardSteps.technicalCardId, id));

    if (input.steps.length > 0) {
      await this.db.insert(technicalCardSteps).values(
        input.steps.map((s) => ({
          technicalCardId: id,
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target ?? null,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'OWN' as const,
        })),
      );
    }

    return this.getById(scope, id);
  }

  async clone(scope: OwnerScope, id: number): Promise<TechnicalCardDetail> {
    const card = await this.getById(scope, id);

    const [inserted] = await this.db
      .insert(technicalCards)
      .values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        sourceCardId: card.sourceCardId,
        sourceVersion: card.sourceVersion,
        origin: 'CLONE',
        titleAr: card.titleAr,
        category: card.category,
        isPermanent: card.isPermanent,
        plannedStart: card.plannedStart,
        plannedEnd: card.plannedEnd,
      })
      .returning();

    if (inserted && card.steps.length > 0) {
      await this.db.insert(technicalCardSteps).values(
        card.steps.map((s) => ({
          technicalCardId: inserted.id,
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target,
          dependsOnPositions: s.dependsOnPositions,
          origin: s.origin,
        })),
      );
    }

    return this.getById(scope, inserted!.id);
  }

  async resetToReference(scope: OwnerScope, id: number): Promise<void> {
    const card = await this.getById(scope, id);
    if (card.origin !== 'REFERENCE') {
      throw new AppError(ErrorCode.CARD_NOT_REFERENCE);
    }
    if (!card.sourceCardId) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    if (await this.hasStarted(id)) {
      throw new AppError(ErrorCode.CARD_TASK_STARTED);
    }

    const [refCard] = await this.db
      .select()
      .from(referenceCards)
      .where(eq(referenceCards.id, card.sourceCardId));
    if (!refCard || !refCard.publishedVersion) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.replaceWithReference(id, card.sourceCardId, refCard.publishedVersion);
  }

  async archive(scope: OwnerScope, id: number): Promise<void> {
    await this.getById(scope, id); // ownership check: 404 for another adviser's card
    await this.db
      .update(technicalCards)
      .set({ archivedAt: sql`now()` })
      .where(eq(technicalCards.id, id));
  }

  /** A task from this card has moved past PLANNED (2.15): reset-to-reference is then refused. */
  async hasStarted(cardId: number): Promise<boolean> {
    const [row] = await this.db
      .select({ id: programItems.id })
      .from(programItems)
      .where(and(eq(programItems.technicalCardId, cardId), ne(programItems.status, 'PLANNED')))
      .limit(1);
    return row !== undefined;
  }
}
