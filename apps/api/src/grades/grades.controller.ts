import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AuthPrincipal,
  batchGradeSchema,
  type BatchGradeInput,
  type GradeGrid,
  saveGradeMatchesSchema,
  type SaveGradeMatchesInput,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, CurrentUser, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GradesService } from './grades.service';

@AdviserScoped()
@Controller('grades')
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  @Post('matches')
  @AllowPreviousYear()
  @HttpCode(HttpStatus.NO_CONTENT)
  async saveMatches(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(saveGradeMatchesSchema)) body: SaveGradeMatchesInput,
  ): Promise<void> {
    await this.gradesService.saveMatches(scope, body.items);
  }

  @Get()
  @AllowPreviousYear()
  async getGrid(
    @Scope() scope: OwnerScope,
    @Query('classId') classId?: string,
    @Query('term') term?: string,
  ): Promise<GradeGrid> {
    const cid = classId ? Number(classId) : undefined;
    return this.gradesService.getGrid(scope, cid, term || 'T1');
  }

  @Put('batch')
  async batchUpdate(
    @Scope() scope: OwnerScope,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(batchGradeSchema)) body: BatchGradeInput,
  ): Promise<{ updated: number }> {
    return this.gradesService.batchUpdate(scope, body, user.userId);
  }
}
