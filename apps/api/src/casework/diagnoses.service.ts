import { forwardRef, Inject, Injectable } from '@nestjs/common';
import {
  type AdviserSupportCreateInput,
  type AdviserSupportDto,
  type AdviserSupportUpdateInput,
  AppError,
  type DiagnosisSnapshot,
  type DiagnosisSupport,
  type DiagnosisView,
  type DirectionShedDto,
  ErrorCode,
  type RequiredProcedureDto,
  type SupportCounselorDto,
  type SupportStudentDto,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { DiagnosisResourcesService } from '../admin/diagnosis-resources.service';
import {
  type AdviserSupportRow,
  DiagnosesRepository,
  type DiagnosisListFilters,
} from './diagnoses.repository';

@Injectable()
export class DiagnosesService {
  constructor(
    private readonly diagnosesRepo: DiagnosesRepository,
    @Inject(forwardRef(() => DiagnosisResourcesService))
    private readonly resourcesService: DiagnosisResourcesService,
  ) {}

  async listCatalogue(
    scope: OwnerScope,
    filters?: DiagnosisListFilters,
  ): Promise<DiagnosisView[]> {
    const [rows, privates] = await Promise.all([
      this.diagnosesRepo.listDiagnoses(this.diagnosesRepo.executor, filters),
      this.diagnosesRepo.listAdviserSupports(this.diagnosesRepo.executor, scope),
    ]);

    const privatesByDiag = new Map<number | null, AdviserSupportRow[]>();
    for (const p of privates) {
      const list = privatesByDiag.get(p.diagnosisId) ?? [];
      list.push(p);
      privatesByDiag.set(p.diagnosisId, list);
    }

    const resourceMap = await this.resourcesService.getResourcesForDiagnoses(rows.map((r) => r.id));

    return rows.map((r) =>
      this.diagnosesRepo.toMergedView(r, privatesByDiag.get(r.id) ?? [], resourceMap.get(r.id)),
    );
  }

  async getDiagnosis(scope: OwnerScope, id: number): Promise<DiagnosisView> {
    const row = await this.diagnosesRepo.findDiagnosisById(this.diagnosesRepo.executor, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);

    const [privates, resources] = await Promise.all([
      this.diagnosesRepo.listAdviserSupports(this.diagnosesRepo.executor, scope, id),
      this.resourcesService.getResourcesForDiagnosis(id),
    ]);

    return this.diagnosesRepo.toMergedView(row, privates, resources);
  }

  async snapshot(diagnosisId: number): Promise<DiagnosisSnapshot> {
    const row = await this.diagnosesRepo.findDiagnosisById(this.diagnosesRepo.executor, diagnosisId);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);

    const resources = await this.resourcesService.getResourcesForDiagnosis(diagnosisId);
    return this.toSnapshot(row, resources);
  }

  /**
   * One snapshot per diagnosis, in two queries whatever the count (analyses resolve every
   * rule's diagnosis at once). Archived or unknown ids are left out of the map.
   */
  async snapshotsByIds(diagnosisIds: number[]): Promise<Map<number, DiagnosisSnapshot>> {
    const rows = await this.diagnosesRepo.findDiagnosesByIds(this.diagnosesRepo.executor, [
      ...new Set(diagnosisIds),
    ]);
    if (rows.length === 0) return new Map();
    const resources = await this.resourcesService.getResourcesForDiagnoses(rows.map((r) => r.id));
    const none = { supportStudents: [], supportCounselors: [], requiredProcedures: [], directionSheds: [] };
    return new Map(rows.map((row) => [row.id, this.toSnapshot(row, resources.get(row.id) ?? none)]));
  }

  private toSnapshot(
    row: NonNullable<Awaited<ReturnType<DiagnosesRepository['findDiagnosisById']>>>,
    resources: Awaited<ReturnType<DiagnosisResourcesService['getResourcesForDiagnosis']>>,
  ): DiagnosisSnapshot {
    return {
      id: row.id,
      version: row.version,
      titleAr: row.titleAr,
      categoryAr: row.categoryAr,
      supports: row.supports ?? [],
      ...resources,
      diagnosisIds: [row.id],
      items: [
        {
          id: row.id,
          titleAr: row.titleAr,
          categoryAr: row.categoryAr,
          supportStudents: resources.supportStudents,
          supportCounselors: resources.supportCounselors,
          requiredProcedures: resources.requiredProcedures,
          directionSheds: resources.directionSheds,
        },
      ],
    };
  }

  async snapshotMultiple(diagnosisIds: number[]): Promise<DiagnosisSnapshot | null> {
    if (!diagnosisIds || diagnosisIds.length === 0) return null;
    if (diagnosisIds.length === 1) return this.snapshot(diagnosisIds[0]!);

    const rows = await this.diagnosesRepo.findDiagnosesByIds(
      this.diagnosesRepo.executor,
      diagnosisIds,
    );
    if (rows.length === 0) return null;

    const resourceMap = await this.resourcesService.getResourcesForDiagnoses(rows.map((r) => r.id));
    const first = rows[0]!;
    const allSupports: DiagnosisSupport[] = [];
    const supportStudents: SupportStudentDto[] = [];
    const supportCounselors: SupportCounselorDto[] = [];
    const requiredProcedures: RequiredProcedureDto[] = [];
    const directionSheds: DirectionShedDto[] = [];
    const items: DiagnosisSnapshot['items'] = [];

    const emptyResources = {
      supportStudents: [] as SupportStudentDto[],
      supportCounselors: [] as SupportCounselorDto[],
      requiredProcedures: [] as RequiredProcedureDto[],
      directionSheds: [] as DirectionShedDto[],
    };

    for (const r of rows) {
      for (const s of r.supports ?? []) {
        if (!allSupports.some((existing) => existing.key === s.key)) {
          allSupports.push(s);
        }
      }
      const resources = resourceMap.get(r.id) ?? emptyResources;
      items.push({
        id: r.id,
        titleAr: r.titleAr,
        categoryAr: r.categoryAr,
        supportStudents: resources.supportStudents,
        supportCounselors: resources.supportCounselors,
        requiredProcedures: resources.requiredProcedures,
        directionSheds: resources.directionSheds,
      });
      pushUniqueById(supportStudents, resources.supportStudents);
      pushUniqueById(supportCounselors, resources.supportCounselors);
      pushUniqueById(requiredProcedures, resources.requiredProcedures);
      pushUniqueById(directionSheds, resources.directionSheds);
    }

    return {
      id: first.id,
      version: first.version,
      titleAr: rows.map((r) => r.titleAr).join(' • '),
      categoryAr: first.categoryAr,
      supports: allSupports,
      supportStudents,
      supportCounselors,
      requiredProcedures,
      directionSheds,
      diagnosisIds: rows.map((r) => r.id),
      items,
    };
  }

  async createSupport(
    scope: OwnerScope,
    input: AdviserSupportCreateInput,
  ): Promise<AdviserSupportDto> {
    const created = await this.diagnosesRepo.insertAdviserSupport(this.diagnosesRepo.executor, {
      adviserId: scope.adviserId,
      diagnosisId: input.diagnosisId ?? null,
      titleAr: input.titleAr,
      bodyAr: input.bodyAr,
    });
    return this.diagnosesRepo.toSupportDto(created);
  }

  async updateSupport(
    scope: OwnerScope,
    id: number,
    input: AdviserSupportUpdateInput,
  ): Promise<AdviserSupportDto> {
    const existing = await this.diagnosesRepo.findOwnedSupportById(
      this.diagnosesRepo.executor,
      scope,
      id,
    );
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const updated = await this.diagnosesRepo.updateAdviserSupport(this.diagnosesRepo.executor, id, {
      titleAr: input.titleAr ?? existing.titleAr,
      bodyAr: input.bodyAr ?? existing.bodyAr,
      updatedAt: new Date(),
    });
    return this.diagnosesRepo.toSupportDto(updated!);
  }

  async archiveSupport(scope: OwnerScope, id: number): Promise<void> {
    const existing = await this.diagnosesRepo.findOwnedSupportById(
      this.diagnosesRepo.executor,
      scope,
      id,
    );
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    await this.diagnosesRepo.updateAdviserSupport(this.diagnosesRepo.executor, id, {
      archivedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async suggestSupport(scope: OwnerScope, id: number): Promise<AdviserSupportDto> {
    const existing = await this.diagnosesRepo.findOwnedSupportById(
      this.diagnosesRepo.executor,
      scope,
      id,
    );
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

    const updated = await this.diagnosesRepo.updateAdviserSupport(this.diagnosesRepo.executor, id, {
      suggestedAt: new Date(),
      suggestionStatus: 'PENDING',
      updatedAt: new Date(),
    });
    return this.diagnosesRepo.toSupportDto(updated!);
  }
}

function pushUniqueById<T extends { id: number }>(target: T[], incoming: T[]): void {
  for (const item of incoming) {
    if (!target.some((e) => e.id === item.id)) {
      target.push(item);
    }
  }
}
