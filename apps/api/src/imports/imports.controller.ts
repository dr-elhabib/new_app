import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  importCheckSchema,
  type ImportCheckInput,
  importCommitSchema,
  type ImportCommitInput,
  type ImportCommitResult,
  type ImportReport,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ImportsService } from './imports.service';

export type { ImportCheckInput as CheckImportDto, ImportCommitInput as CommitImportDto };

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
    @Body(new ZodValidationPipe(importCheckSchema)) body: ImportCheckInput,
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
    @Body(new ZodValidationPipe(importCommitSchema)) body: ImportCommitInput,
  ): Promise<ImportCommitResult> {
    return this.imports.commit(scope, kind, body.fileId, body.skipRows ?? [], body.options);
  }

  @AdviserScoped()
  @Get()
  async listBatches(@Scope() scope: OwnerScope, @Query('kind') kind?: string) {
    return this.imports.listBatches(scope, kind);
  }
}
