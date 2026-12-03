import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import {
  type GroupView,
  type InterviewView,
  pastSchoolingGroupSchema,
  pastSchoolingInterviewSchema,
  type PastSchoolingReportView,
  type PastSchoolingResponse,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../../access/decorators';
import type { OwnerScope } from '../../access/scope';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PastSchoolingService } from './past-schooling.service';

@AdviserScoped()
@Controller('analyses/past-schooling')
export class PastSchoolingController {
  constructor(private readonly pastSchooling: PastSchoolingService) {}

  @Get()
  @AllowPreviousYear()
  async get(
    @Scope() scope: OwnerScope,
    @Query('q') q?: string,
    @Query('run') run?: string,
  ): Promise<PastSchoolingResponse> {
    const shouldRun = run === 'true' || run === '1';
    const { resolved: _internal, ...response } = await this.pastSchooling.get(scope, q, shouldRun);
    return response;
  }

  @Get('report')
  @AllowPreviousYear()
  getReport(@Scope() scope: OwnerScope): Promise<PastSchoolingReportView> {
    return this.pastSchooling.getReport(scope);
  }

  @Post('groups')
  @HttpCode(HttpStatus.CREATED)
  acceptGroup(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(pastSchoolingGroupSchema)) body: { ruleId: number },
  ): Promise<GroupView> {
    return this.pastSchooling.acceptGroup(scope, body.ruleId);
  }

  @Post('interviews')
  @HttpCode(HttpStatus.CREATED)
  planInterview(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(pastSchoolingInterviewSchema)) body: { ruleId: number; studentId: number },
  ): Promise<InterviewView> {
    return this.pastSchooling.planInterview(scope, body.ruleId, body.studentId);
  }
}
