import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  adviserSupportCreateSchema,
  type AdviserSupportCreateInput,
  type AdviserSupportDto,
  adviserSupportUpdateSchema,
  type AdviserSupportUpdateInput,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DiagnosesService } from './diagnoses.service';

@AdviserScoped()
@Controller('supports')
export class SupportsController {
  constructor(private readonly diagnosesService: DiagnosesService) {}

  @Post()
  @AllowPreviousYear()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(adviserSupportCreateSchema)) body: AdviserSupportCreateInput,
  ): Promise<AdviserSupportDto> {
    return this.diagnosesService.createSupport(scope, body);
  }

  @Patch(':id')
  @AllowPreviousYear()
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(adviserSupportUpdateSchema)) body: AdviserSupportUpdateInput,
  ): Promise<AdviserSupportDto> {
    return this.diagnosesService.updateSupport(scope, id, body);
  }

  @Post(':id/archive')
  @AllowPreviousYear()
  @HttpCode(HttpStatus.NO_CONTENT)
  async archive(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.diagnosesService.archiveSupport(scope, id);
  }

  @Post(':id/suggest')
  @AllowPreviousYear()
  @HttpCode(HttpStatus.OK)
  async suggest(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<AdviserSupportDto> {
    return this.diagnosesService.suggestSupport(scope, id);
  }
}
