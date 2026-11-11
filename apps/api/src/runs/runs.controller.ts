import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { type RunSummary, type StoredRun, type Term } from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { RunsService } from './runs.service';

export interface StartRunDto {
  analysisCode: string;
  term?: Term;
  inputs?: unknown;
}

@Controller('runs')
export class RunsController {
  constructor(private readonly runs: RunsService) {}

  @AdviserScoped()
  @Post()
  @HttpCode(202)
  async start(
    @Scope() scope: OwnerScope,
    @Body() body: StartRunDto,
  ): Promise<{ runId: number }> {
    return this.runs.start(scope, body.analysisCode, body.term ?? null, body.inputs ?? {});
  }

  @AdviserScoped()
  @Get()
  async list(
    @Scope() scope: OwnerScope,
    @Query('analysisCode') analysisCode?: string,
    @Query('term') term?: string,
  ): Promise<RunSummary[]> {
    return this.runs.list(scope, {
      analysisCode: analysisCode || undefined,
      term: (term as Term) || undefined,
    });
  }

  @AdviserScoped()
  @Get(':id')
  async get(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<StoredRun> {
    return this.runs.get(scope, id);
  }
}
