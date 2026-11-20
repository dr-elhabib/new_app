import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import {
  AppError,
  type AudienceDto,
  type CardDiagnosisDto,
  checkStepDependencies,
  type CreateTechnicalCardInput,
  ErrorCode,
  type GeneralObjectiveDto,
  type HumanToolDto,
  type OfficialTextDto,
  type PublishReport,
  type PublicationTarget,
  type SubObjectiveDto,
  type TcCategoryDto,
  type TechnicalCardDetail,
  type TechnicalCardRow,
  type TechnicalCardStepDto,
  type UpdateTechnicalCardInput,
} from '@oriachad/shared';
import { and, eq, ilike, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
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

  private async copyJoinsFromReference(
    executor: any,
    refCardId: number,
    technicalCardId: number,
  ): Promise<void> {
    const [auds, objs, hts, diags, ots] = await Promise.all([
      executor
        .select()
        .from(referenceCardAudiences)
        .where(eq(referenceCardAudiences.referenceCardId, refCardId)),
      executor
        .select()
        .from(referenceCardObjectives)
        .where(eq(referenceCardObjectives.referenceCardId, refCardId)),
      executor
        .select()
        .from(referenceCardHumanTools)
        .where(eq(referenceCardHumanTools.referenceCardId, refCardId)),
      executor
        .select()
        .from(referenceCardDiagnoses)
        .where(eq(referenceCardDiagnoses.referenceCardId, refCardId)),
      executor
        .select()
        .from(referenceCardOfficialTexts)
        .where(eq(referenceCardOfficialTexts.referenceCardId, refCardId)),
    ]);

    if (auds.length > 0) {
      await executor.insert(technicalCardAudiences).values(
        auds.map((a: any) => ({
          technicalCardId,
          audienceId: a.audienceId,
        })),
      );
    }
    if (objs.length > 0) {
      await executor.insert(technicalCardObjectives).values(
        objs.map((o: any) => ({
          technicalCardId,
          objectiveId: o.objectiveId,
        })),
      );
    }
    if (hts.length > 0) {
      await executor.insert(technicalCardHumanTools).values(
        hts.map((h: any) => ({
          technicalCardId,
          humanToolId: h.humanToolId,
        })),
      );
    }
    if (diags.length > 0) {
      await executor.insert(technicalCardDiagnoses).values(
        diags.map((d: any) => ({
          technicalCardId,
          diagnosisId: d.diagnosisId,
        })),
      );
    }
    if (ots.length > 0) {
      await executor.insert(technicalCardOfficialTexts).values(
        ots.map((ot: any) => ({
          technicalCardId,
          officialTextId: ot.officialTextId,
        })),
      );
    }
  }

  private async copyJoinsFromTechnical(
    executor: any,
    sourceCardId: number,
    targetCardId: number,
  ): Promise<void> {
    const [auds, objs, hts, diags, ots] = await Promise.all([
      executor
        .select()
        .from(technicalCardAudiences)
        .where(eq(technicalCardAudiences.technicalCardId, sourceCardId)),
      executor
        .select()
        .from(technicalCardObjectives)
        .where(eq(technicalCardObjectives.technicalCardId, sourceCardId)),
      executor
        .select()
        .from(technicalCardHumanTools)
        .where(eq(technicalCardHumanTools.technicalCardId, sourceCardId)),
      executor
        .select()
        .from(technicalCardDiagnoses)
        .where(eq(technicalCardDiagnoses.technicalCardId, sourceCardId)),
      executor
        .select()
        .from(technicalCardOfficialTexts)
        .where(eq(technicalCardOfficialTexts.technicalCardId, sourceCardId)),
    ]);

    if (auds.length > 0) {
      await executor.insert(technicalCardAudiences).values(
        auds.map((a: any) => ({
          technicalCardId: targetCardId,
          audienceId: a.audienceId,
        })),
      );
    }
    if (objs.length > 0) {
      await executor.insert(technicalCardObjectives).values(
        objs.map((o: any) => ({
          technicalCardId: targetCardId,
          objectiveId: o.objectiveId,
        })),
      );
    }
    if (hts.length > 0) {
      await executor.insert(technicalCardHumanTools).values(
        hts.map((h: any) => ({
          technicalCardId: targetCardId,
          humanToolId: h.humanToolId,
        })),
      );
    }
    if (diags.length > 0) {
      await executor.insert(technicalCardDiagnoses).values(
        diags.map((d: any) => ({
          technicalCardId: targetCardId,
          diagnosisId: d.diagnosisId,
        })),
      );
    }
    if (ots.length > 0) {
      await executor.insert(technicalCardOfficialTexts).values(
        ots.map((ot: any) => ({
          technicalCardId: targetCardId,
          officialTextId: ot.officialTextId,
        })),
      );
    }
  }

  private async clearTechnicalJoins(executor: any, technicalCardId: number): Promise<void> {
    await Promise.all([
      executor
        .delete(technicalCardAudiences)
        .where(eq(technicalCardAudiences.technicalCardId, technicalCardId)),
      executor
        .delete(technicalCardObjectives)
        .where(eq(technicalCardObjectives.technicalCardId, technicalCardId)),
      executor
        .delete(technicalCardHumanTools)
        .where(eq(technicalCardHumanTools.technicalCardId, technicalCardId)),
      executor
        .delete(technicalCardDiagnoses)
        .where(eq(technicalCardDiagnoses.technicalCardId, technicalCardId)),
      executor
        .delete(technicalCardOfficialTexts)
        .where(eq(technicalCardOfficialTexts.technicalCardId, technicalCardId)),
    ]);
  }

  private async setTechnicalJoins(
    executor: any,
    technicalCardId: number,
    input: {
      audienceIds?: number[];
      objectiveIds?: number[];
      humanToolIds?: number[];
      diagnosisIds?: number[];
      officialTextIds?: number[];
    },
  ): Promise<void> {
    if (input.audienceIds !== undefined) {
      await executor
        .delete(technicalCardAudiences)
        .where(eq(technicalCardAudiences.technicalCardId, technicalCardId));
      if (input.audienceIds.length > 0) {
        await executor.insert(technicalCardAudiences).values(
          input.audienceIds.map((audienceId) => ({
            technicalCardId,
            audienceId,
          })),
        );
      }
    }
    if (input.objectiveIds !== undefined) {
      await executor
        .delete(technicalCardObjectives)
        .where(eq(technicalCardObjectives.technicalCardId, technicalCardId));
      if (input.objectiveIds.length > 0) {
        await executor.insert(technicalCardObjectives).values(
          input.objectiveIds.map((objectiveId) => ({
            technicalCardId,
            objectiveId,
          })),
        );
      }
    }
    if (input.humanToolIds !== undefined) {
      await executor
        .delete(technicalCardHumanTools)
        .where(eq(technicalCardHumanTools.technicalCardId, technicalCardId));
      if (input.humanToolIds.length > 0) {
        await executor.insert(technicalCardHumanTools).values(
          input.humanToolIds.map((humanToolId) => ({
            technicalCardId,
            humanToolId,
          })),
        );
      }
    }
    if (input.diagnosisIds !== undefined) {
      await executor
        .delete(technicalCardDiagnoses)
        .where(eq(technicalCardDiagnoses.technicalCardId, technicalCardId));
      if (input.diagnosisIds.length > 0) {
        await executor.insert(technicalCardDiagnoses).values(
          input.diagnosisIds.map((diagnosisId) => ({
            technicalCardId,
            diagnosisId,
          })),
        );
      }
    }
    if (input.officialTextIds !== undefined) {
      await executor
        .delete(technicalCardOfficialTexts)
        .where(eq(technicalCardOfficialTexts.technicalCardId, technicalCardId));
      if (input.officialTextIds.length > 0) {
        await executor.insert(technicalCardOfficialTexts).values(
          input.officialTextIds.map((officialTextId) => ({
            technicalCardId,
            officialTextId,
          })),
        );
      }
    }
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
        categoryId: refCard.categoryId,
        timeType: refCard.timeType,
        isPermanent: refCard.isPermanent,
        materielToots: refCard.materielToots,
        feedback: refCard.feedback,
        image: refCard.image,
        runMonth: refCard.runMonth,
        runWeek: refCard.runWeek,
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

    if (inserted) {
      await this.copyJoinsFromReference(this.db, refCardId, inserted.id);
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
        categoryId: refCard.categoryId,
        timeType: refCard.timeType,
        isPermanent: refCard.isPermanent,
        materielToots: refCard.materielToots,
        feedback: refCard.feedback,
        image: refCard.image,
        runMonth: refCard.runMonth,
        runWeek: refCard.runWeek,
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

    await this.clearTechnicalJoins(this.db, technicalCardId);
    await this.copyJoinsFromReference(this.db, refCardId, technicalCardId);
  }

  async list(
    scope: OwnerScope,
    filters?: { origin?: string; q?: string; category?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' },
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
      conditions.push(
        or(
          ilike(technicalCards.titleAr, q),
          ilike(technicalCards.category, q),
        )!,
      );
    }

    const cards = await this.db
      .select()
      .from(technicalCards)
      .where(and(...conditions));

    const result: TechnicalCardRow[] = [];
    for (const card of cards) {
      const [steps, audienceRows] = await Promise.all([
        this.db
          .select({ id: technicalCardSteps.id })
          .from(technicalCardSteps)
          .where(eq(technicalCardSteps.technicalCardId, card.id)),
        this.db
          .select({
            id: audiences.id,
            nameAr: audiences.nameAr,
            archivedAt: audiences.archivedAt,
          })
          .from(technicalCardAudiences)
          .innerJoin(audiences, eq(technicalCardAudiences.audienceId, audiences.id))
          .where(eq(technicalCardAudiences.technicalCardId, card.id)),
      ]);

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
        categoryId: card.categoryId,
        origin: card.origin as TechnicalCardRow['origin'],
        timeType: card.timeType,
        isPermanent: card.isPermanent,
        isModified: card.isModified,
        updateAvailable,
        stepsCount: steps.length,
        audiences: audienceRows.map((a: any) => ({
          id: a.id,
          nameAr: a.nameAr,
          archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
        })),
      });
    }

    const sortBy = filters?.sortBy || 'titleAr';
    const sortOrder = filters?.sortOrder || 'asc';
    result.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'category') {
        cmp = (a.category || '').localeCompare(b.category || '');
      } else if (sortBy === 'origin') {
        cmp = (a.origin || '').localeCompare(b.origin || '');
      } else if (sortBy === 'timeType') {
        cmp = (a.timeType || '').localeCompare(b.timeType || '');
      } else if (sortBy === 'stepsCount') {
        cmp = a.stepsCount - b.stepsCount;
      } else {
        cmp = a.titleAr.localeCompare(b.titleAr);
      }
      return sortOrder === 'desc' ? -cmp : cmp;
    });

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

    return this.toDto(card, steps, updateAvailable, changelog);
  }

  private async toDto(
    card: typeof technicalCards.$inferSelect,
    steps: Array<typeof technicalCardSteps.$inferSelect>,
    updateAvailable: boolean,
    changelog: TechnicalCardDetail['changelog'],
    executor: any = this.db,
  ): Promise<TechnicalCardDetail> {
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
          archivedAt: officialTexts.archivedAt,
        })
        .from(technicalCardOfficialTexts)
        .innerJoin(officialTexts, eq(technicalCardOfficialTexts.officialTextId, officialTexts.id))
        .where(eq(technicalCardOfficialTexts.technicalCardId, card.id)),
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

  async create(
    scope: OwnerScope,
    input: CreateTechnicalCardInput,
  ): Promise<TechnicalCardDetail> {
    checkStepDependencies(input.steps);

    const timeType = input.timeType ?? (input.isPermanent ? 'PERMANENT' : 'TEMPORARY');
    const isPermanent = timeType === 'PERMANENT' || !!input.isPermanent;

    const [inserted] = await this.db
      .insert(technicalCards)
      .values({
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

    if (inserted) {
      await this.setTechnicalJoins(this.db, inserted.id, input);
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

    const updateData: Partial<typeof technicalCards.$inferInsert> = {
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

    await this.db
      .update(technicalCards)
      .set(updateData)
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

    await this.setTechnicalJoins(this.db, id, input);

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

    if (inserted) {
      await this.copyJoinsFromTechnical(this.db, id, inserted.id);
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
