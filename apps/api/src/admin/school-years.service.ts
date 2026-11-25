import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type SchoolYearInput } from '@oriachad/shared';
import { SchoolYearService } from '../access/school-year.service';
import { UnitOfWork } from '../db/unit-of-work';
import { SchoolYearsAdminRepository } from './school-years.repository';

@Injectable()
export class SchoolYearsAdminService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: SchoolYearsAdminRepository,
    private readonly yearService: SchoolYearService,
  ) {}

  async listAll(filters?: { status?: string; q?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' }) {
    return this.repo.listWithDetails(this.repo.executor, filters);
  }

  async create(actorUserId: number, input: SchoolYearInput): Promise<{ id: number }> {
    const existing = await this.repo.findByLabel(this.repo.executor, input.label);
    if (existing) {
      throw new AppError(ErrorCode.VALIDATION, {
        details: { issues: [{ field: 'label', message: 'السنة الدراسية موجودة مسبقاً' }] },
      });
    }

    const order = input.order ?? (await this.repo.getMaxOrder(this.repo.executor)) + 1;

    const yearId = await this.uow.execute(async (tx) => {
      const year = await this.repo.insertYear(tx, {
        label: input.label,
        order,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
        published: false,
      });
      if (!year) throw new AppError(ErrorCode.UNKNOWN);

      await this.repo.replaceTermsAndHolidays(tx, year.id, input, false);
      await this.repo.recordAudit(tx, {
        actorUserId,
        action: 'SCHOOL_YEAR_CREATED',
        targetType: 'school_year',
        targetId: String(year.id),
      });

      return year.id;
    });

    return { id: yearId };
  }

  async update(actorUserId: number, id: number, input: SchoolYearInput): Promise<void> {
    await this.uow.execute(async (tx) => {
      const existing = await this.repo.findById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

      await this.repo.updateYear(tx, id, {
        label: input.label,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
        ...(input.order !== undefined ? { order: input.order } : {}),
      });
      await this.repo.replaceTermsAndHolidays(tx, id, input, true);
      await this.repo.recordAudit(tx, {
        actorUserId,
        action: 'SCHOOL_YEAR_UPDATED',
        targetType: 'school_year',
        targetId: String(id),
      });
    });

    this.yearService.invalidate();
  }

  async publish(actorUserId: number, id: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      const existing = await this.repo.findById(tx, id);
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND);

      await this.repo.updateYear(tx, id, { published: true });
      await this.repo.recordAudit(tx, {
        actorUserId,
        action: 'SCHOOL_YEAR_PUBLISHED',
        targetType: 'school_year',
        targetId: String(id),
      });
    });

    this.yearService.invalidate();
  }
}
