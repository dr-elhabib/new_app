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
  SchoolType,
  type SchoolTypeOrAll,
  type UpdateCardInput,
} from '@oriachad/shared';
import { AppEvents } from '../common/events.service';
import { UnitOfWork } from '../db/unit-of-work';
import {
  type ReferenceCardJoinIds,
  type ReferenceCardListFilters,
  ReferenceCardsRepository,
} from './reference-cards.repository';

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
    private readonly uow: UnitOfWork,
    private readonly repo: ReferenceCardsRepository,
    @Inject(CARD_DISTRIBUTOR) private readonly distributor: CardDistributor,
    private readonly events: AppEvents,
  ) {}

  async list(filters?: ReferenceCardListFilters): Promise<ReferenceCardDto[]> {
    return this.repo.listCardsWithSteps(this.repo.executor, filters);
  }

  async getById(id: number): Promise<ReferenceCardDto> {
    const card = await this.repo.findById(this.repo.executor, id);
    if (!card) throw new AppError(ErrorCode.NOT_FOUND);
    const steps = await this.repo.findSteps(this.repo.executor, card.id);
    return this.repo.toDto(this.repo.executor, card, steps);
  }

  async create(input: CreateCardInput, actorUserId?: number): Promise<ReferenceCardDto> {
    assertValidStepDependencies(input.steps);

    const code =
      input.code?.trim() ||
      (await this.generateNextCode({
        categoryId: input.categoryId,
        category: input.category,
        audience: input.audience,
      }));

    const result = await this.uow.execute(async (tx) => {
      const existing = await this.repo.findByCode(tx, code);
      if (existing) throw new AppError(ErrorCode.CONFLICT, { details: { code } });

      const timeType = input.timeType ?? (input.isPermanent ? 'PERMANENT' : 'TEMPORARY');
      const isPermanent = timeType === 'PERMANENT' || !!input.isPermanent;
      const card = await this.repo.insertCard(tx, {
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
      });
      if (!card) throw new AppError(ErrorCode.CONFLICT);

      const insertedSteps = await this.repo.replaceSteps(
        tx,
        card.id,
        input.steps.map((s) => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target ?? null,
          dependsOnPositions: s.dependsOnPositions ?? [],
        })),
      );

      await this.repo.setJoins(tx, card.id, input);
      await this.repo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_CREATED',
        targetType: 'REFERENCE_CARD',
        targetId: String(card.id),
      });

      return { card, insertedSteps };
    });

    return this.repo.toDto(this.repo.executor, result.card, result.insertedSteps);
  }

  async update(id: number, input: UpdateCardInput, actorUserId?: number): Promise<ReferenceCardDto> {
    assertValidStepDependencies(input.steps);

    const result = await this.uow.execute(async (tx) => {
      const card = await this.repo.findById(tx, id);
      if (!card) throw new AppError(ErrorCode.NOT_FOUND);

      if (input.code && input.code !== card.code) {
        const existing = await this.repo.findByCode(tx, input.code);
        if (existing) throw new AppError(ErrorCode.CONFLICT, { details: { code: input.code } });
      }

      const newVersion = card.publishedVersion !== null ? card.publishedVersion + 1 : card.version;
      const timeType = input.timeType ?? card.timeType;
      const isPermanent = timeType === 'PERMANENT' || !!input.isPermanent;

      const updated = await this.repo.updateCard(tx, id, {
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
      });

      const insertedSteps = await this.repo.replaceSteps(
        tx,
        id,
        input.steps.map((s) => ({
          position: s.position,
          titleAr: s.titleAr,
          kind: s.kind,
          target: s.target ?? null,
          dependsOnPositions: s.dependsOnPositions ?? [],
        })),
      );

      await this.repo.setJoins(tx, id, input);
      await this.repo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_UPDATED',
        targetType: 'REFERENCE_CARD',
        targetId: String(id),
      });

      return { updated: updated!, insertedSteps };
    });

    return this.repo.toDto(this.repo.executor, result.updated, result.insertedSteps);
  }

  setCardAudiences(cardId: number, ids: number[]) {
    return this.replaceJoins(cardId, { audienceIds: ids });
  }

  setCardObjectives(cardId: number, ids: number[]) {
    return this.replaceJoins(cardId, { objectiveIds: ids });
  }

  setCardHumanTools(cardId: number, ids: number[]) {
    return this.replaceJoins(cardId, { humanToolIds: ids });
  }

  setCardDiagnoses(cardId: number, ids: number[]) {
    return this.replaceJoins(cardId, { diagnosisIds: ids });
  }

  setCardOfficialTexts(cardId: number, ids: number[]) {
    return this.replaceJoins(cardId, { officialTextIds: ids });
  }

  private async replaceJoins(
    cardId: number,
    joins: ReferenceCardJoinIds,
    actorUserId?: number,
  ): Promise<ReferenceCardDto> {
    await this.uow.execute(async (tx) => {
      const card = await this.repo.findById(tx, cardId);
      if (!card) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.setJoins(tx, cardId, joins);
      await this.repo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_LINKS_UPDATED',
        targetType: 'REFERENCE_CARD',
        targetId: String(cardId),
        meta: JSON.stringify({ fields: Object.keys(joins) }),
      });
    });
    return this.getById(cardId);
  }

  async archive(id: number, actorUserId?: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      const card = await this.repo.findById(tx, id);
      if (!card) throw new AppError(ErrorCode.NOT_FOUND);

      await this.repo.updateCard(tx, id, { archivedAt: new Date(), updatedAt: new Date() });
      await this.repo.recordAudit(tx, {
        actorUserId: actorUserId ?? null,
        action: 'REFERENCE_CARD_ARCHIVED',
        targetType: 'REFERENCE_CARD',
        targetId: String(id),
      });
    });
  }

  async publish(
    id: number,
    noteAr: string,
    target: PublicationTarget,
    actorUserId?: number,
  ): Promise<PublishReport> {
    const card = await this.repo.findById(this.repo.executor, id);
    if (!card) throw new AppError(ErrorCode.NOT_FOUND);

    const report = await this.distributor.distribute(card.id, card.version, target);

    const changelogEntry: CardChangelogEntry = {
      version: card.version,
      noteAr,
      at: new Date().toISOString(),
    };
    const changelog = [...(card.changelog ?? []), changelogEntry];

    await this.uow.execute(async (tx) => {
      await this.repo.updateCard(tx, id, {
        publishedVersion: card.version,
        changelog,
        updatedAt: new Date(),
      });
      await this.repo.recordPublication(tx, {
        referenceCardId: card.id,
        version: card.version,
        target,
        publishedByUserId: actorUserId ?? null,
        report,
      });
      await this.repo.recordAudit(tx, {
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

  async generateNextCode(options?: {
    categoryId?: number;
    category?: string;
    audience?: SchoolTypeOrAll;
  }): Promise<string> {
    let catCode = 'TCE';
    if (options?.categoryId) {
      const cat = await this.repo.findCategoryById(this.repo.executor, options.categoryId);
      if (cat?.code) catCode = cat.code;
      else if (cat?.nameAr) catCode = resolveCategoryCodeFromName(cat.nameAr);
    } else if (options?.category) {
      catCode = resolveCategoryCodeFromName(options.category);
    }

    const catUpper = catCode.trim().toUpperCase();
    const catPrefix = catUpper.startsWith('TC') ? catUpper : `TC${catUpper}`;

    let audLetter = 'S';
    if (options?.audience === SchoolType.PRIMARY) audLetter = 'P';
    else if (options?.audience === SchoolType.MIDDLE) audLetter = 'M';
    else if (options?.audience === SchoolType.SECONDARY) audLetter = 'S';
    else if (options?.audience === 'ALL') audLetter = 'A';

    const prefix = `${catPrefix}${audLetter}`;
    const codes = await this.repo.listCodesByPrefix(this.repo.executor, prefix);

    let maxNum = 0;
    const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
    for (const code of codes) {
      const match = code.match(re);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
  }
}

function assertValidStepDependencies(
  steps: Parameters<typeof checkStepDependencies>[0],
): void {
  const depCheck = checkStepDependencies(steps);
  if (!depCheck.ok) {
    throw new AppError(
      depCheck.code === 'STEP_CYCLE' ? ErrorCode.STEP_CYCLE : ErrorCode.STEP_UNKNOWN_DEPENDENCY,
      { details: { position: depCheck.position } },
    );
  }
}

function resolveCategoryCodeFromName(name: string): string {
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
