import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type JournalCreateInput,
  journalCreateSchema,
  type JournalEntryView,
  type JournalReport,
  type JournalReportKind,
  type JournalUpdateInput,
  journalUpdateSchema,
  isOfficialReportKind,
  type OfficialReportQuery,
  officialReportQuerySchema,
  type OfficialReportView,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { JournalService } from './journal.service';
import { OfficialReportService } from './official-report.service';

const KINDS = new Set<JournalReportKind>(['daily', 'monthly', 'term', 'annual']);

@AdviserScoped()
@Controller('journal')
export class JournalController {
  constructor(
    private readonly journal: JournalService,
    private readonly officialReports: OfficialReportService,
  ) {}

  @Get()
  @AllowPreviousYear()
  list(
    @Scope() scope: OwnerScope,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.journal.list(scope, {
      from,
      to,
      type,
      q,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sortBy,
      sortOrder,
    });
  }

  @Get('reports/:kind')
  @AllowPreviousYear()
  report(
    @Scope() scope: OwnerScope,
    @Param('kind') kind: string,
    @Query('period') period?: string,
  ): Promise<JournalReport> {
    if (!KINDS.has(kind as JournalReportKind)) throw new AppError(ErrorCode.NOT_FOUND);
    return this.journal.report(scope, kind as JournalReportKind, period);
  }

  @Get('official-reports/:kind')
  @AllowPreviousYear()
  officialReport(
    @Scope() scope: OwnerScope,
    @Param('kind') kind: string,
    @Query(new ZodValidationPipe(officialReportQuerySchema)) query: OfficialReportQuery,
  ): Promise<OfficialReportView> {
    if (!isOfficialReportKind(kind)) throw new AppError(ErrorCode.NOT_FOUND);
    return this.officialReports.build(scope, kind, query.period);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(journalCreateSchema)) body: JournalCreateInput,
  ): Promise<JournalEntryView> {
    return this.journal.create(scope, body);
  }

  @Patch(':id')
  update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(journalUpdateSchema)) body: JournalUpdateInput,
  ): Promise<JournalEntryView> {
    return this.journal.update(scope, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.journal.remove(scope, id);
  }
}
