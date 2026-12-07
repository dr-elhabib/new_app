import { Body, Controller, Get, Param, ParseIntPipe, Put, Query, Res } from '@nestjs/common';
import {
  type ClassDesiresResponse,
  classDesiresUpsertSchema,
  type ClassDesiresUpsertInput,
  type DesireChangeView,
  desiresClassQuerySchema,
  type DesiresClassQuery,
  unofferedOptionToggleSchema,
  type UnofferedOptionToggleInput,
} from '@oriachad/shared';
import type { Response } from 'express';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DesiresService } from './desires.service';

@AdviserScoped()
@Controller('orientation/desires')
export class DesiresController {
  constructor(private readonly desiresService: DesiresService) {}

  @Get()
  @AllowPreviousYear()
  getClassDesires(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(desiresClassQuerySchema)) query: DesiresClassQuery,
  ): Promise<ClassDesiresResponse> {
    return this.desiresService.getClassDesires(scope, query.classId);
  }

  @Put('class/:classId')
  saveClassDesires(
    @Scope() scope: OwnerScope,
    @Param('classId', ParseIntPipe) classId: number,
    @Body(new ZodValidationPipe(classDesiresUpsertSchema)) body: ClassDesiresUpsertInput,
  ): Promise<ClassDesiresResponse> {
    return this.desiresService.saveClassDesires(scope, classId, body);
  }

  @Put('unoffered-options')
  toggleUnofferedOption(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(unofferedOptionToggleSchema)) body: UnofferedOptionToggleInput,
  ): Promise<{ optionId: number; enabled: boolean }> {
    return this.desiresService.toggleUnofferedOption(scope, body);
  }

  @Get('history/:studentId')
  @AllowPreviousYear()
  getStudentHistory(
    @Scope() scope: OwnerScope,
    @Param('studentId', ParseIntPipe) studentId: number,
  ): Promise<DesireChangeView[]> {
    return this.desiresService.getStudentDesireHistory(scope, studentId);
  }

  @Get('template/:classId')
  @AllowPreviousYear()
  async downloadTemplate(
    @Scope() scope: OwnerScope,
    @Param('classId', ParseIntPipe) classId: number,
    @Res() res: Response,
  ): Promise<void> {
    const buffer = await this.desiresService.buildTemplateXlsx(scope, classId);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="desires-${classId}.xlsx"`);
    res.send(buffer);
  }
}
