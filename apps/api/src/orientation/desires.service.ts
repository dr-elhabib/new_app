import { Injectable } from '@nestjs/common';
import {
  AppError,
  type ClassDesiresResponse,
  type ClassDesiresUpsertInput,
  type DesireChangeView,
  ErrorCode,
  ORIENTATION_LEVELS,
  type OrientationOptionView,
  preOrientationSettingsBodySchema,
  type StudentDesireView,
  type UnofferedOrientationOptionView,
  type UnofferedOptionToggleInput,
  validateDesireWishes,
} from '@oriachad/shared';
import ExcelJS from 'exceljs';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import {
  type ClassStudentRow,
  DesiresRepository,
  type OwnedOrientationClassRow,
} from './desires.repository';

const ORIENTATION_LEVEL_SET: ReadonlySet<string> = new Set(ORIENTATION_LEVELS);

export interface ClassDesiresContext {
  cls: OwnedOrientationClassRow;
  students: ClassStudentRow[];
  allowedOptions: OrientationOptionView[];
  unofferedOptions: UnofferedOrientationOptionView[];
}

@Injectable()
export class DesiresService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: DesiresRepository,
  ) {}

  async getClassContext(
    executor: Database,
    scope: OwnerScope,
    classId: number,
  ): Promise<ClassDesiresContext> {
    const cls = await this.repo.findOwnedOrientationClass(executor, scope, classId);
    if (!cls) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'classId' });
    }
    if (!ORIENTATION_LEVEL_SET.has(cls.levelCode)) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'classId' });
    }

    const [students, allOptions, offeredSpecialties, rawSettings] = await Promise.all([
      this.repo.listActiveStudentsInClass(executor, scope, classId),
      this.repo.listOptionsForLevelAndStream(executor, cls.levelCode, cls.sourceStreamCode),
      cls.levelCode === '1AS'
        ? this.repo.listOfferedSpecialtyIds(executor, scope.adviserId)
        : Promise.resolve(new Set<number>()),
      cls.levelCode === '1AS'
        ? this.repo.getOrientationSettingsBody(executor, scope)
        : Promise.resolve(null),
    ]);

    const parsedSettings = preOrientationSettingsBodySchema.safeParse(rawSettings ?? {});
    const enabledSet = new Set(
      parsedSettings.success ? parsedSettings.data.enabledUnofferedOptionIds : [],
    );

    const unofferedBase = allOptions.filter(
      (opt) =>
        cls.levelCode === '1AS' &&
        opt.targetSpecialtyId !== null &&
        !offeredSpecialties.has(opt.targetSpecialtyId),
    );
    const inUseSet = await this.repo.listInUseOptionIds(
      executor,
      scope,
      unofferedBase.map((o) => o.id),
    );

    const unofferedOptions: UnofferedOrientationOptionView[] = unofferedBase.map((opt) => ({
      ...opt,
      enabled: enabledSet.has(opt.id),
      inUse: inUseSet.has(opt.id),
    }));

    const allowedOptions = allOptions.filter((opt) => {
      if (cls.levelCode !== '1AS' || opt.targetSpecialtyId === null) return true;
      return offeredSpecialties.has(opt.targetSpecialtyId) || enabledSet.has(opt.id);
    });

    return { cls, students, allowedOptions, unofferedOptions };
  }

  async getClassDesires(scope: OwnerScope, classId: number): Promise<ClassDesiresResponse> {
    return this.buildClassDesiresResponse(this.uow.db, scope, classId);
  }

  async getStudentDesireHistory(
    scope: OwnerScope,
    studentId: number,
  ): Promise<DesireChangeView[]> {
    const owned = await this.repo.isStudentOwned(this.uow.db, scope, studentId);
    if (!owned) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'studentId' });
    }
    return this.repo.listDesireChanges(this.uow.db, scope, { studentId });
  }

  async saveClassDesires(
    scope: OwnerScope,
    classId: number,
    input: ClassDesiresUpsertInput,
  ): Promise<ClassDesiresResponse> {
    return this.uow.execute(async (tx) => {
      const ctx = await this.getClassContext(tx, scope, classId);
      const enrolledIds = new Set(ctx.students.map((s) => s.studentId));
      const allowedIds = new Set(ctx.allowedOptions.map((o) => o.id));

      const targetStudentIds: number[] = [];
      const rowsToInsert: Array<{ studentId: number; rank: number; optionId: number }> = [];
      const reasonsByStudentId = new Map<number, string | null>();

      for (const item of input.items) {
        if (!enrolledIds.has(item.studentId)) {
          throw new AppError(ErrorCode.NOT_FOUND, { field: 'studentId' });
        }
        const errCode = validateDesireWishes(item.wishes, allowedIds);
        if (errCode) {
          throw new AppError(ErrorCode.VALIDATION, {
            field: 'wishes',
            details: { code: errCode, studentId: item.studentId },
          });
        }
        targetStudentIds.push(item.studentId);
        if (item.reasonAr !== undefined) {
          reasonsByStudentId.set(item.studentId, item.reasonAr ?? null);
        }
        for (const wish of item.wishes) {
          rowsToInsert.push({
            studentId: item.studentId,
            rank: wish.rank,
            optionId: wish.optionId,
          });
        }
      }

      await this.repo.replaceStudentDesires(tx, scope, targetStudentIds, rowsToInsert, {
        source: input.source,
        reasonsByStudentId,
      });
      return this.buildClassDesiresResponse(tx, scope, classId);
    });
  }

  async toggleUnofferedOption(
    scope: OwnerScope,
    input: UnofferedOptionToggleInput,
  ): Promise<{ optionId: number; enabled: boolean }> {
    return this.uow.execute(async (tx) => {
      const option = await this.repo.findOptionById(tx, input.optionId);
      if (!option) {
        throw new AppError(ErrorCode.NOT_FOUND, { field: 'optionId' });
      }
      if (option.levelCode !== '1AS' || option.type !== 'STREAM' || option.targetSpecialtyId === null) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'optionId' });
      }

      if (!input.enabled) {
        const inUse = await this.repo.isOptionReferencedInDesires(tx, scope, input.optionId);
        if (inUse) {
          throw new AppError(ErrorCode.CONFLICT, { field: 'optionId' });
        }
      }

      const rawSettings = await this.repo.getOrientationSettingsBody(tx, scope);
      const parsed = preOrientationSettingsBodySchema.parse(rawSettings ?? {});
      const nextIds = new Set(parsed.enabledUnofferedOptionIds);
      if (input.enabled) {
        nextIds.add(input.optionId);
      } else {
        nextIds.delete(input.optionId);
      }

      await this.repo.upsertOrientationSettingsBody(tx, scope, {
        ...parsed,
        enabledUnofferedOptionIds: [...nextIds],
      });

      return { optionId: input.optionId, enabled: input.enabled };
    });
  }

  async buildTemplateXlsx(scope: OwnerScope, classId: number): Promise<Buffer> {
    const { ctx, response } = await this.loadClassDesires(this.uow.db, scope, classId);
    // The birth date tells apart two students with the same name when the file is imported back.
    const birthDateOf = new Map(ctx.students.map((s) => [s.studentId, s.birthDate]));
    const wishCount = Math.max(1, Math.min(6, response.allowedOptions.length));

    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('الرغبات', {
      views: [{ rightToLeft: true }],
    });

    const headers = [
      'اللقب والاسم',
      'تاريخ الميلاد',
      ...Array.from({ length: wishCount }, (_, i) => `الرغبة ${i + 1}`),
    ];
    sheet.addRow(headers);
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };

    for (const st of response.students) {
      const wishMap = new Map(st.wishes.map((w) => [w.rank, w.optionNameAr]));
      const rowValues = [
        st.studentNameAr,
        birthDateOf.get(st.studentId) ?? '',
        ...Array.from({ length: wishCount }, (_, i) => wishMap.get(i + 1) ?? ''),
      ];
      sheet.addRow(rowValues);
    }

    sheet.columns = [
      { width: 28 },
      { width: 16 },
      ...Array.from({ length: wishCount }, () => ({ width: 32 })),
    ];

    if (response.allowedOptions.length > 0 && response.students.length > 0) {
      const optionsSheet = wb.addWorksheet('_options', { state: 'veryHidden' });
      response.allowedOptions.forEach((opt, idx) => {
        optionsSheet.getCell(idx + 1, 1).value = opt.nameAr;
      });
      const formula = `'_options'!$A$1:$A$${response.allowedOptions.length}`;
      const lastRow = response.students.length + 1;
      for (let r = 2; r <= lastRow; r++) {
        for (let c = 3; c < 3 + wishCount; c++) {
          sheet.getCell(r, c).dataValidation = {
            type: 'list',
            allowBlank: true,
            formulae: [formula],
          };
        }
      }
    }

    const arrayBuffer = await wb.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  private async buildClassDesiresResponse(
    executor: Database,
    scope: OwnerScope,
    classId: number,
  ): Promise<ClassDesiresResponse> {
    return (await this.loadClassDesires(executor, scope, classId)).response;
  }

  private async loadClassDesires(
    executor: Database,
    scope: OwnerScope,
    classId: number,
  ): Promise<{ ctx: ClassDesiresContext; response: ClassDesiresResponse }> {
    const ctx = await this.getClassContext(executor, scope, classId);
    const studentIds = ctx.students.map((s) => s.studentId);
    const desireRows = await this.repo.listDesiresForStudents(executor, scope, studentIds);

    const wishesByStudent = new Map<number, StudentDesireView['wishes']>();
    for (const row of desireRows) {
      const list = wishesByStudent.get(row.studentId) ?? [];
      list.push({
        rank: row.rank,
        optionId: row.optionId,
        optionNameAr: row.optionNameAr,
        optionType: row.optionType,
      });
      wishesByStudent.set(row.studentId, list);
    }

    const students: StudentDesireView[] = ctx.students.map((s) => ({
      studentId: s.studentId,
      studentNameAr: s.studentNameAr,
      classId: ctx.cls.id,
      classCode: ctx.cls.code,
      levelCode: ctx.cls.levelCode,
      sourceStreamCode: ctx.cls.sourceStreamCode,
      wishes: wishesByStudent.get(s.studentId) ?? [],
    }));

    const missingStudents = students
      .filter((s) => s.wishes.length === 0)
      .map((s) => ({ studentId: s.studentId, studentNameAr: s.studentNameAr }));

    const response: ClassDesiresResponse = {
      classId: ctx.cls.id,
      classCode: ctx.cls.code,
      levelCode: ctx.cls.levelCode,
      sourceStreamCode: ctx.cls.sourceStreamCode,
      students,
      allowedOptions: ctx.allowedOptions,
      unofferedOptions: ctx.unofferedOptions,
      completeness: {
        filled: students.length - missingStudents.length,
        total: students.length,
        missingStudents,
      },
    };
    return { ctx, response };
  }
}
