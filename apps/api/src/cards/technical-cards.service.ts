import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  AppError,
  checkStepDependencies,
  type CreateTechnicalCardInput,
  ErrorCode,
  NotificationKind,
  type PublicationTarget,
  type PublishReport,
  type TechnicalCardDetail,
  type TechnicalCardRow,
  type UpdateTechnicalCardInput,
} from '@oriachad/shared';
import { SchoolYearService } from '../access/school-year.service';
import type { OwnerScope } from '../access/scope';
import type { CardDistributor } from '../admin/reference-cards.service';
import { AppEvents } from '../common/events.service';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { NotificationsService } from '../notifications/notifications.service';
import {
  type TechnicalCardListFilters,
  TechnicalCardsRepository,
} from './technical-cards.repository';

@Injectable()
export class TechnicalCardsService implements CardDistributor, OnModuleInit {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: TechnicalCardsRepository,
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
    const schoolType = await this.repo.findUserSchoolType(this.repo.executor, userId);
    if (!schoolType) return;

    const yearId = await this.schoolYearService.currentYearId();
    if (!yearId) return;

    const published = await this.repo.listPublishedReferenceCards(this.repo.executor);
    for (const card of published) {
      if (card.audience !== 'ALL' && card.audience !== schoolType) continue;
      await this.copyReferenceCard(userId, yearId, card.id, card.publishedVersion!);
    }
  }

  async distribute(
    referenceCardId: number,
    version: number,
    target: PublicationTarget,
  ): Promise<PublishReport> {
    const report: PublishReport = { copied: 0, notified: 0, skipped: 0 };
    const yearId = await this.schoolYearService.currentYearId();
    if (!yearId) return report;

    const advisers = await this.repo.findTargetAdvisers(
      this.repo.executor,
      target,
      referenceCardId,
    );

    for (const adviser of advisers) {
      const existing = await this.repo.findReferenceCopyForAdviser(
        this.repo.executor,
        adviser.id,
        yearId,
        referenceCardId,
      );

      if (!existing) {
        await this.copyReferenceCard(adviser.id, yearId, referenceCardId, version);
        report.copied++;
      } else if (!existing.isModified) {
        await this.replaceWithReference(existing.id, referenceCardId, version);
        report.copied++;
      } else {
        report.notified++;
      }
      await this.notifications.notify(adviser.id, NotificationKind.CARD_UPDATE_AVAILABLE, {
        referenceCardId,
        version,
      });
    }

    return report;
  }

  private async copyReferenceCard(
    adviserId: number,
    yearId: number,
    refCardId: number,
    version: number,
  ): Promise<number> {
    const found = await this.repo.findReferenceCardWithSteps(this.repo.executor, refCardId);
    if (!found) return 0;

    return this.uow.execute(async (tx) => {
      const { refCard, steps } = found;
      const inserted = await this.repo.insertCard(tx, {
        adviserId,
        schoolYearId: yearId,
        sourceCardId: refCardId,
        sourceVersion: version,
        isModified: false,
        origin: 'REFERENCE',
        titleAr: refCard.titleAr,
        category: refCard.category,
        categoryId: refCard.categoryId,
        timeType: refCard.timeType,
        isPermanent: refCard.isPermanent,
        materielToots: refCard.materielToots,
        feedback: refCard.feedback,
        image: refCard.image,
        runMonth: refCard.runMonth,
        runWeek: refCard.runWeek,
      });

      await this.repo.replaceSteps(
        tx,
        inserted.id,
        steps.map((s) => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'REFERENCE' as const,
        })),
      );
      await this.repo.copyJoinsFromReference(tx, refCardId, inserted.id);
      return inserted.id;
    });
  }

  private async replaceWithReference(
    technicalCardId: number,
    refCardId: number,
    version: number,
  ): Promise<void> {
    const found = await this.repo.findReferenceCardWithSteps(this.repo.executor, refCardId);
    if (!found) return;

    await this.uow.execute(async (tx) => {
      const { refCard, steps } = found;
      await this.repo.updateCard(tx, technicalCardId, {
        sourceVersion: version,
        isModified: false,
        titleAr: refCard.titleAr,
        category: refCard.category,
        categoryId: refCard.categoryId,
        timeType: refCard.timeType,
        isPermanent: refCard.isPermanent,
        materielToots: refCard.materielToots,
        feedback: refCard.feedback,
        image: refCard.image,
        runMonth: refCard.runMonth,
        runWeek: refCard.runWeek,
      });

      await this.repo.replaceSteps(
        tx,
        technicalCardId,
        steps.map((s) => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'REFERENCE' as const,
        })),
      );
      await this.repo.copyJoinsFromReference(tx, refCardId, technicalCardId);
    });
  }

  async list(scope: OwnerScope, filters?: TechnicalCardListFilters): Promise<TechnicalCardRow[]> {
    return this.repo.listRows(this.repo.executor, scope, filters);
  }

  async getById(
    scope: OwnerScope,
    id: number,
    executor: Executor = this.repo.executor,
  ): Promise<TechnicalCardDetail> {
    const detail = await this.repo.findDetailById(executor, scope, id);
    if (!detail) throw new AppError(ErrorCode.NOT_FOUND);
    return detail;
  }

  async create(scope: OwnerScope, input: CreateTechnicalCardInput): Promise<TechnicalCardDetail> {
    checkStepDependencies(input.steps);

    const timeType = input.timeType ?? (input.isPermanent ? 'PERMANENT' : 'TEMPORARY');
    const isPermanent = timeType === 'PERMANENT' || !!input.isPermanent;

    return this.uow.execute(async (tx) => {
      const inserted = await this.repo.insertCard(tx, {
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        origin: 'OWN',
        titleAr: input.titleAr,
        category: input.category ?? '',
        categoryId: input.categoryId ?? null,
        timeType,
        isPermanent,
        materielToots: input.materielToots ?? null,
        feedback: input.feedback ?? null,
        image: input.image ?? null,
        runMonth: input.runMonth ?? null,
        runWeek: input.runWeek ?? null,
        plannedStart: input.plannedStart ?? null,
        plannedEnd: input.plannedEnd ?? null,
      });

      await this.repo.replaceSteps(
        tx,
        inserted.id,
        input.steps.map((s) => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target ?? null,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'OWN' as const,
        })),
      );
      await this.repo.setTechnicalJoins(tx, inserted.id, input);

      return this.getById(scope, inserted.id, tx);
    });
  }

  async update(
    scope: OwnerScope,
    id: number,
    input: UpdateTechnicalCardInput,
  ): Promise<TechnicalCardDetail> {
    const card = await this.getById(scope, id);
    checkStepDependencies(input.steps);

    const isModified = card.origin === 'REFERENCE' ? true : card.isModified;
    const updateData: Parameters<TechnicalCardsRepository['updateCard']>[2] = {
      titleAr: input.titleAr,
      isModified,
      runMonth: input.runMonth !== undefined ? input.runMonth : card.runMonth,
      runWeek: input.runWeek !== undefined ? input.runWeek : card.runWeek,
      plannedStart: input.plannedStart !== undefined ? input.plannedStart : card.plannedStart,
      plannedEnd: input.plannedEnd !== undefined ? input.plannedEnd : card.plannedEnd,
    };
    if (input.category !== undefined) updateData.category = input.category;
    if (input.categoryId !== undefined) updateData.categoryId = input.categoryId;
    if (input.timeType !== undefined) {
      updateData.timeType = input.timeType;
      updateData.isPermanent = input.timeType === 'PERMANENT';
    } else if (input.isPermanent !== undefined) {
      updateData.isPermanent = input.isPermanent;
      updateData.timeType = input.isPermanent ? 'PERMANENT' : 'TEMPORARY';
    }
    if (input.materielToots !== undefined) updateData.materielToots = input.materielToots;
    if (input.feedback !== undefined) updateData.feedback = input.feedback;
    if (input.image !== undefined) updateData.image = input.image;

    return this.uow.execute(async (tx) => {
      await this.repo.updateCard(tx, id, updateData);
      await this.repo.replaceSteps(
        tx,
        id,
        input.steps.map((s) => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target ?? null,
          dependsOnPositions: s.dependsOnPositions,
          origin: 'OWN' as const,
        })),
      );
      await this.repo.setTechnicalJoins(tx, id, input);
      return this.getById(scope, id, tx);
    });
  }

  async clone(scope: OwnerScope, id: number): Promise<TechnicalCardDetail> {
    const card = await this.getById(scope, id);

    return this.uow.execute(async (tx) => {
      const inserted = await this.repo.insertCard(tx, {
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        sourceCardId: card.sourceCardId,
        sourceVersion: card.sourceVersion,
        origin: 'CLONE',
        titleAr: card.titleAr,
        category: card.category,
        categoryId: card.categoryId,
        timeType: card.timeType,
        isPermanent: card.isPermanent,
        materielToots: card.materielToots,
        feedback: card.feedback,
        image: card.image,
        runMonth: card.runMonth,
        runWeek: card.runWeek,
        plannedStart: card.plannedStart,
        plannedEnd: card.plannedEnd,
      });

      await this.repo.replaceSteps(
        tx,
        inserted.id,
        card.steps.map((s) => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target,
          dependsOnPositions: s.dependsOnPositions,
          origin: s.origin,
        })),
      );
      await this.repo.copyJoinsFromTechnical(tx, id, inserted.id);
      return this.getById(scope, inserted.id, tx);
    });
  }

  async resetToReference(scope: OwnerScope, id: number): Promise<void> {
    const card = await this.getById(scope, id);
    if (card.origin !== 'REFERENCE') throw new AppError(ErrorCode.CARD_NOT_REFERENCE);
    if (!card.sourceCardId) throw new AppError(ErrorCode.NOT_FOUND);
    if (await this.hasStarted(id)) throw new AppError(ErrorCode.CARD_TASK_STARTED);

    const found = await this.repo.findReferenceCardWithSteps(this.repo.executor, card.sourceCardId);
    if (!found || !found.refCard.publishedVersion) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    await this.replaceWithReference(id, card.sourceCardId, found.refCard.publishedVersion);
  }

  async archive(scope: OwnerScope, id: number): Promise<void> {
    await this.getById(scope, id);
    await this.repo.archiveCard(this.repo.executor, id);
  }

  /** A task from this card has moved past PLANNED (2.15): reset-to-reference is then refused. */
  async hasStarted(cardId: number): Promise<boolean> {
    return this.repo.hasStartedProgramItem(this.repo.executor, cardId);
  }
}
