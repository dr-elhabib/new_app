import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import type { DiagnosisView } from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { DiagnosesService } from './diagnoses.service';

@AdviserScoped()
@Controller('diagnoses')
export class DiagnosesController {
  constructor(private readonly diagnosesService: DiagnosesService) {}

  @Get()
  @AllowPreviousYear()
  async list(
    @Scope() scope: OwnerScope,
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('analysis') analysis?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ): Promise<DiagnosisView[]> {
    return this.diagnosesService.listCatalogue(scope, { q, category, analysis, sortBy, sortOrder });
  }

  @Get(':id')
  @AllowPreviousYear()
  async getById(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<DiagnosisView> {
    return this.diagnosesService.getDiagnosis(scope, id);
  }
}
