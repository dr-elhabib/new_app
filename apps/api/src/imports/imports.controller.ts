import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { ImportReport } from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ImportsService } from './imports.service';

export interface CheckImportDto {
  fileId: number;
  options?: unknown;
}

export interface CommitImportDto {
  fileId: number;
  skipRows?: number[];
  options?: unknown;
}

@Controller('imports')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @AdviserScoped()
  @AllowPreviousYear()
  @Post(':kind/check')
  @HttpCode(200)
  async check(
    @Scope() scope: OwnerScope,
    @Param('kind') kind: string,
    @Body() body: CheckImportDto,
  ): Promise<ImportReport<unknown>> {
    return this.imports.check(scope, kind, body.fileId, body.options);
  }

  @AdviserScoped()
  @AllowPreviousYear()
  @Post(':kind/commit')
  @HttpCode(200)
  async commit(
    @Scope() scope: OwnerScope,
    @Param('kind') kind: string,
    @Body() body: CommitImportDto,
  ): Promise<{ batchId: number; committed: number }> {
    return this.imports.commit(scope, kind, body.fileId, body.skipRows ?? [], body.options);
  }

  @AdviserScoped()
  @Get()
  async listBatches(@Scope() scope: OwnerScope, @Query('kind') kind?: string) {
    return this.imports.listBatches(scope, kind);
  }
}
