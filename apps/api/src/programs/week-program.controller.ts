import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import {
  type AutoFillReport,
  type CopyWeekReport,
  type PutWeekSlotInput,
  putWeekSlotSchema,
  type WeekSlotView,
  type WeekView,
} from '@oriachad/shared';
import type { Response } from 'express';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { WeekProgramService } from './week-program.service';

@AdviserScoped()
@Controller('program/week')
export class WeekProgramController {
  constructor(private readonly weeks: WeekProgramService) {}

  @Get(':week')
  @AllowPreviousYear()
  get(@Scope() scope: OwnerScope, @Param('week', ParseIntPipe) week: number): Promise<WeekView> {
    return this.weeks.get(scope, week);
  }

  @Get(':week/ics')
  @AllowPreviousYear()
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  async ics(
    @Scope() scope: OwnerScope,
    @Param('week', ParseIntPipe) week: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    res.setHeader('Content-Disposition', `attachment; filename="week-${week}.ics"`);
    return this.weeks.ics(scope, week);
  }

  @Post(':week/auto-fill')
  @HttpCode(HttpStatus.OK)
  autoFill(
    @Scope() scope: OwnerScope,
    @Param('week', ParseIntPipe) week: number,
  ): Promise<AutoFillReport> {
    return this.weeks.autoFill(scope, week);
  }

  @Post(':week/copy-previous')
  @HttpCode(HttpStatus.OK)
  copyPrevious(
    @Scope() scope: OwnerScope,
    @Param('week', ParseIntPipe) week: number,
  ): Promise<CopyWeekReport> {
    return this.weeks.copyPrevious(scope, week);
  }

  @Put(':week/slots/:day/:period')
  put(
    @Scope() scope: OwnerScope,
    @Param('week', ParseIntPipe) week: number,
    @Param('day', ParseIntPipe) day: number,
    @Param('period', ParseIntPipe) period: number,
    @Body(new ZodValidationPipe(putWeekSlotSchema)) body: PutWeekSlotInput,
  ): Promise<WeekSlotView> {
    return this.weeks.put(scope, week, day, period, body);
  }

  @Delete(':week/slots/:day/:period')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Scope() scope: OwnerScope,
    @Param('week', ParseIntPipe) week: number,
    @Param('day', ParseIntPipe) day: number,
    @Param('period', ParseIntPipe) period: number,
  ): Promise<void> {
    return this.weeks.remove(scope, week, day, period);
  }
}
