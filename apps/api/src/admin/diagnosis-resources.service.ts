import { Injectable } from '@nestjs/common';
import {
  AppError,
  type AuthPrincipal,
  type CreateDiagnosisCategoryInput,
  type CreateDirectionShedInput,
  type CreateRequiredProcedureInput,
  type CreateSupportCounselorInput,
  type CreateSupportStudentInput,
  type DiagnosisCategoryDto,
  type DirectionShedDto,
  ErrorCode,
  type RequiredProcedureDto,
  type SupportCounselorDto,
  type SupportStudentDto,
  type UpdateDiagnosisCategoryInput,
  type UpdateDirectionShedInput,
  type UpdateRequiredProcedureInput,
  type UpdateSupportCounselorInput,
  type UpdateSupportStudentInput,
  UserRole,
} from '@oriachad/shared';
import { AuditService } from '../common/audit.service';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import {
  type DiagnosisResourcesBundle,
  DiagnosisResourcesRepository,
} from './diagnosis-resources.repository';

@Injectable()
export class DiagnosisResourcesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: DiagnosisResourcesRepository,
    private readonly audit: AuditService,
  ) {}

  private async audited<T>(
    action: string,
    targetType: string,
    actorUserId: number | null,
    fn: (tx: Executor) => Promise<{ id: number; result: T }>,
  ): Promise<T> {
    return this.uow.execute(async (tx) => {
      const { id, result } = await fn(tx);
      await this.audit.record(tx, {
        actorUserId,
        action,
        targetType,
        targetId: String(id),
      });
      return result;
    });
  }

  // ── Diagnosis Categories ──────────────────────────────────────────

  listDiagnosisCategories(q?: string): Promise<DiagnosisCategoryDto[]> {
    return this.repo.listDiagnosisCategories(this.repo.executor, q);
  }

  createDiagnosisCategory(
    user: AuthPrincipal,
    input: CreateDiagnosisCategoryInput,
  ): Promise<DiagnosisCategoryDto> {
    return this.audited('DIAGNOSIS_CATEGORY_CREATED', 'diagnosis_category', user.userId, async (tx) => {
      const row = await this.repo.insertDiagnosisCategory(tx, {
        nameAr: input.nameAr,
        description: input.description ?? null,
      });
      return { id: row.id, result: row };
    });
  }

  async updateDiagnosisCategory(
    id: number,
    input: UpdateDiagnosisCategoryInput,
  ): Promise<DiagnosisCategoryDto> {
    return this.audited('DIAGNOSIS_CATEGORY_UPDATED', 'diagnosis_category', null, async (tx) => {
      const existing = await this.repo.findDiagnosisCategoryById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateDiagnosisCategory(tx, id, {
        nameAr: input.nameAr ?? existing.nameAr,
        description: input.description !== undefined ? input.description : existing.description,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveDiagnosisCategory(id: number): Promise<void> {
    await this.audited('DIAGNOSIS_CATEGORY_ARCHIVED', 'diagnosis_category', null, async (tx) => {
      const existing = await this.repo.findDiagnosisCategoryById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateDiagnosisCategory(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── Support Students ──────────────────────────────────────────────

  listSupportStudents(user?: AuthPrincipal, q?: string): Promise<SupportStudentDto[]> {
    return this.repo.listSupportStudents(this.repo.executor, user, q);
  }

  createSupportStudent(user: AuthPrincipal, input: CreateSupportStudentInput): Promise<SupportStudentDto> {
    const isAdviser = user.role === UserRole.ADVISER;
    return this.audited('SUPPORT_STUDENT_CREATED', 'support_student', user.userId, async (tx) => {
      const row = await this.repo.insertSupportStudent(tx, {
        nameAr: input.nameAr,
        url: input.url ?? null,
        fileName: input.fileName ?? null,
        fileType: input.fileType ?? null,
        description: input.description ?? null,
        sec1Title: input.sec1Title ?? null,
        sec1Desc: input.sec1Desc ?? null,
        sec2Title: input.sec2Title ?? null,
        sec2Desc: input.sec2Desc ?? null,
        notice: input.notice ?? null,
        adviserId: isAdviser ? (user.adviserId ?? user.userId) : null,
        isPublished: !isAdviser,
      });
      return { id: row.id, result: row };
    });
  }

  async publishSupportStudent(id: number): Promise<SupportStudentDto> {
    return this.audited('SUPPORT_STUDENT_PUBLISHED', 'support_student', null, async (tx) => {
      const existing = await this.repo.findSupportStudentById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateSupportStudent(tx, id, {
        isPublished: true,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async unpublishSupportStudent(id: number): Promise<SupportStudentDto> {
    return this.audited('SUPPORT_STUDENT_UNPUBLISHED', 'support_student', null, async (tx) => {
      const existing = await this.repo.findSupportStudentById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateSupportStudent(tx, id, {
        isPublished: false,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async updateSupportStudent(id: number, input: UpdateSupportStudentInput): Promise<SupportStudentDto> {
    return this.audited('SUPPORT_STUDENT_UPDATED', 'support_student', null, async (tx) => {
      const existing = await this.repo.findSupportStudentById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateSupportStudent(tx, id, {
        nameAr: input.nameAr ?? existing.nameAr,
        url: input.url !== undefined ? input.url : existing.url,
        fileName: input.fileName !== undefined ? input.fileName : existing.fileName,
        fileType: input.fileType !== undefined ? input.fileType : existing.fileType,
        description: input.description !== undefined ? input.description : existing.description,
        sec1Title: input.sec1Title !== undefined ? input.sec1Title : existing.sec1Title,
        sec1Desc: input.sec1Desc !== undefined ? input.sec1Desc : existing.sec1Desc,
        sec2Title: input.sec2Title !== undefined ? input.sec2Title : existing.sec2Title,
        sec2Desc: input.sec2Desc !== undefined ? input.sec2Desc : existing.sec2Desc,
        notice: input.notice !== undefined ? input.notice : existing.notice,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveSupportStudent(id: number): Promise<void> {
    await this.audited('SUPPORT_STUDENT_ARCHIVED', 'support_student', null, async (tx) => {
      const existing = await this.repo.findSupportStudentById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateSupportStudent(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── Support Counselors ────────────────────────────────────────────

  listSupportCounselors(user?: AuthPrincipal, q?: string): Promise<SupportCounselorDto[]> {
    return this.repo.listSupportCounselors(this.repo.executor, user, q);
  }

  createSupportCounselor(user: AuthPrincipal, input: CreateSupportCounselorInput): Promise<SupportCounselorDto> {
    const isAdviser = user.role === UserRole.ADVISER;
    return this.audited('SUPPORT_COUNSELOR_CREATED', 'support_counselor', user.userId, async (tx) => {
      const row = await this.repo.insertSupportCounselor(tx, {
        nameAr: input.nameAr,
        url: input.url ?? null,
        fileName: input.fileName ?? null,
        fileType: input.fileType ?? null,
        description: input.description ?? null,
        sec1Title: input.sec1Title ?? null,
        sec1Desc: input.sec1Desc ?? null,
        sec2Title: input.sec2Title ?? null,
        sec2Desc: input.sec2Desc ?? null,
        notice: input.notice ?? null,
        adviserId: isAdviser ? (user.adviserId ?? user.userId) : null,
        isPublished: !isAdviser,
      });
      return { id: row.id, result: row };
    });
  }

  async publishSupportCounselor(id: number): Promise<SupportCounselorDto> {
    return this.audited('SUPPORT_COUNSELOR_PUBLISHED', 'support_counselor', null, async (tx) => {
      const existing = await this.repo.findSupportCounselorById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateSupportCounselor(tx, id, {
        isPublished: true,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async unpublishSupportCounselor(id: number): Promise<SupportCounselorDto> {
    return this.audited('SUPPORT_COUNSELOR_UNPUBLISHED', 'support_counselor', null, async (tx) => {
      const existing = await this.repo.findSupportCounselorById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateSupportCounselor(tx, id, {
        isPublished: false,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async updateSupportCounselor(id: number, input: UpdateSupportCounselorInput): Promise<SupportCounselorDto> {
    return this.audited('SUPPORT_COUNSELOR_UPDATED', 'support_counselor', null, async (tx) => {
      const existing = await this.repo.findSupportCounselorById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateSupportCounselor(tx, id, {
        nameAr: input.nameAr ?? existing.nameAr,
        url: input.url !== undefined ? input.url : existing.url,
        fileName: input.fileName !== undefined ? input.fileName : existing.fileName,
        fileType: input.fileType !== undefined ? input.fileType : existing.fileType,
        description: input.description !== undefined ? input.description : existing.description,
        sec1Title: input.sec1Title !== undefined ? input.sec1Title : existing.sec1Title,
        sec1Desc: input.sec1Desc !== undefined ? input.sec1Desc : existing.sec1Desc,
        sec2Title: input.sec2Title !== undefined ? input.sec2Title : existing.sec2Title,
        sec2Desc: input.sec2Desc !== undefined ? input.sec2Desc : existing.sec2Desc,
        notice: input.notice !== undefined ? input.notice : existing.notice,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveSupportCounselor(id: number): Promise<void> {
    await this.audited('SUPPORT_COUNSELOR_ARCHIVED', 'support_counselor', null, async (tx) => {
      const existing = await this.repo.findSupportCounselorById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateSupportCounselor(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── Required Procedures ───────────────────────────────────────────

  listRequiredProcedures(q?: string): Promise<RequiredProcedureDto[]> {
    return this.repo.listRequiredProcedures(this.repo.executor, q);
  }

  createRequiredProcedure(input: CreateRequiredProcedureInput): Promise<RequiredProcedureDto> {
    return this.audited('REQUIRED_PROCEDURE_CREATED', 'required_procedure', null, async (tx) => {
      const row = await this.repo.insertRequiredProcedure(tx, {
        nameAr: input.nameAr,
        badge: input.badge ?? null,
        description: input.description ?? null,
        party: input.party ?? null,
        timing: input.timing ?? null,
        registry: input.registry ?? null,
        steps: input.steps ?? [],
        notice: input.notice ?? null,
      });
      return { id: row.id, result: row };
    });
  }

  async updateRequiredProcedure(id: number, input: UpdateRequiredProcedureInput): Promise<RequiredProcedureDto> {
    return this.audited('REQUIRED_PROCEDURE_UPDATED', 'required_procedure', null, async (tx) => {
      const existing = await this.repo.findRequiredProcedureById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateRequiredProcedure(tx, id, {
        nameAr: input.nameAr ?? existing.nameAr,
        badge: input.badge !== undefined ? input.badge : existing.badge,
        description: input.description !== undefined ? input.description : existing.description,
        party: input.party !== undefined ? input.party : existing.party,
        timing: input.timing !== undefined ? input.timing : existing.timing,
        registry: input.registry !== undefined ? input.registry : existing.registry,
        steps: input.steps !== undefined ? input.steps : existing.steps,
        notice: input.notice !== undefined ? input.notice : existing.notice,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveRequiredProcedure(id: number): Promise<void> {
    await this.audited('REQUIRED_PROCEDURE_ARCHIVED', 'required_procedure', null, async (tx) => {
      const existing = await this.repo.findRequiredProcedureById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateRequiredProcedure(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── Direction Sheds ───────────────────────────────────────────────

  listDirectionSheds(q?: string): Promise<DirectionShedDto[]> {
    return this.repo.listDirectionSheds(this.repo.executor, q);
  }

  createDirectionShed(input: CreateDirectionShedInput): Promise<DirectionShedDto> {
    return this.audited('DIRECTION_SHED_CREATED', 'direction_shed', null, async (tx) => {
      const row = await this.repo.insertDirectionShed(tx, {
        nameAr: input.nameAr,
        badge: input.badge ?? null,
        badgeSub: input.badgeSub ?? null,
        description: input.description ?? null,
        goal: input.goal ?? null,
        method: input.method ?? null,
        tool: input.tool ?? null,
        axesTitle: input.axesTitle ?? null,
        axes: input.axes ?? [],
        tip: input.tip ?? null,
      });
      return { id: row.id, result: row };
    });
  }

  async updateDirectionShed(id: number, input: UpdateDirectionShedInput): Promise<DirectionShedDto> {
    return this.audited('DIRECTION_SHED_UPDATED', 'direction_shed', null, async (tx) => {
      const existing = await this.repo.findDirectionShedById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      const row = await this.repo.updateDirectionShed(tx, id, {
        nameAr: input.nameAr ?? existing.nameAr,
        badge: input.badge !== undefined ? input.badge : existing.badge,
        badgeSub: input.badgeSub !== undefined ? input.badgeSub : existing.badgeSub,
        description: input.description !== undefined ? input.description : existing.description,
        goal: input.goal !== undefined ? input.goal : existing.goal,
        method: input.method !== undefined ? input.method : existing.method,
        tool: input.tool !== undefined ? input.tool : existing.tool,
        axesTitle: input.axesTitle !== undefined ? input.axesTitle : existing.axesTitle,
        axes: input.axes !== undefined ? input.axes : existing.axes,
        tip: input.tip !== undefined ? input.tip : existing.tip,
        updatedAt: new Date(),
      });
      return { id, result: row };
    });
  }

  async archiveDirectionShed(id: number): Promise<void> {
    await this.audited('DIRECTION_SHED_ARCHIVED', 'direction_shed', null, async (tx) => {
      const existing = await this.repo.findDirectionShedById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);
      await this.repo.updateDirectionShed(tx, id, {
        archivedAt: new Date(),
        updatedAt: new Date(),
      });
      return { id, result: undefined };
    });
  }

  // ── Link resources to a diagnosis ─────────────────────────────────

  private async setDiagnosisResource(
    diagnosisId: number,
    kind: string,
    count: number,
    replace: (tx: Executor) => Promise<void>,
  ): Promise<void> {
    await this.uow.execute(async (tx) => {
      if (!(await this.repo.diagnosisExists(tx, diagnosisId))) throw new AppError(ErrorCode.NOT_FOUND);
      await replace(tx);
      await this.audit.record(tx, {
        actorUserId: null,
        action: 'DIAGNOSIS_RESOURCES_UPDATED',
        targetType: 'diagnosis',
        targetId: String(diagnosisId),
        meta: JSON.stringify({ kind, count }),
      });
    });
  }

  setDiagnosisSupportStudents(diagnosisId: number, ids: number[]): Promise<void> {
    return this.setDiagnosisResource(diagnosisId, 'supportStudents', ids.length, (tx) =>
      this.repo.replaceDiagnosisSupportStudents(tx, diagnosisId, ids),
    );
  }

  setDiagnosisSupportCounselors(diagnosisId: number, ids: number[]): Promise<void> {
    return this.setDiagnosisResource(diagnosisId, 'supportCounselors', ids.length, (tx) =>
      this.repo.replaceDiagnosisSupportCounselors(tx, diagnosisId, ids),
    );
  }

  setDiagnosisRequiredProcedures(diagnosisId: number, ids: number[]): Promise<void> {
    return this.setDiagnosisResource(diagnosisId, 'requiredProcedures', ids.length, (tx) =>
      this.repo.replaceDiagnosisRequiredProcedures(tx, diagnosisId, ids),
    );
  }

  setDiagnosisDirectionSheds(diagnosisId: number, ids: number[]): Promise<void> {
    return this.setDiagnosisResource(diagnosisId, 'directionSheds', ids.length, (tx) =>
      this.repo.replaceDiagnosisDirectionSheds(tx, diagnosisId, ids),
    );
  }

  // ── Load resources for a diagnosis (used by DiagnosesService) ─────

  async getResourcesForDiagnosis(diagnosisId: number): Promise<DiagnosisResourcesBundle> {
    const map = await this.repo.getResourcesForDiagnoses(this.repo.executor, [diagnosisId]);
    return (
      map.get(diagnosisId) ?? {
        supportStudents: [],
        supportCounselors: [],
        requiredProcedures: [],
        directionSheds: [],
      }
    );
  }

  getResourcesForDiagnoses(diagnosisIds: number[]): Promise<Map<number, DiagnosisResourcesBundle>> {
    return this.repo.getResourcesForDiagnoses(this.repo.executor, diagnosisIds);
  }
}
