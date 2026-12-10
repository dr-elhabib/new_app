import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  type FollowUpRow,
  type GroupRequestView,
  type GroupView,
  type InterviewView,
  type OrganizationMinutesView,
  type OrganizationFollowUpInput,
  organizationFollowUpSchema,
  type OrganizationGroupInput,
  organizationGroupSchema,
  type OrganizationInterviewInput,
  organizationInterviewSchema,
  type OrganizationOverride,
  type OrganizationOverrideDeleteQuery,
  organizationOverrideDeleteQuerySchema,
  organizationOverrideInputSchema,
  type OrganizationQuery,
  organizationQuerySchema,
  type OrganizationResponse,
  type OrganizationSaveInput,
  organizationSaveSchema,
  type OrganizationSettingsUpsertInput,
  organizationSettingsUpsertSchema,
  type OrganizationSettingsView,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../../access/decorators';
import type { OwnerScope } from '../../access/scope';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { OrganizationActionsService } from './organization-actions.service';
import { OrganizationDocumentsService } from './organization-documents.service';
import { OrganizationExportService } from './organization-export.service';
import { OrganizationSaveService } from './organization-save.service';
import { OrganizationSettingsService } from './organization-settings.service';
import { OrganizationService } from './organization.service';

@AdviserScoped()
@Controller('analyses/educational-organization')
export class OrganizationController {
  constructor(
    private readonly settings: OrganizationSettingsService,
    private readonly org: OrganizationService,
    private readonly saver: OrganizationSaveService,
    private readonly actions: OrganizationActionsService,
    private readonly exporter: OrganizationExportService,
    private readonly documents: OrganizationDocumentsService,
  ) {}

  @Get()
  @AllowPreviousYear()
  async get(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQuery,
  ): Promise<OrganizationResponse> {
    const shouldRun = query.run !== 'false' && query.run !== '0';
    return (await this.org.compute(scope, query.station, shouldRun)).response;
  }

  @Get('settings')
  @AllowPreviousYear()
  getSettings(@Scope() scope: OwnerScope): Promise<OrganizationSettingsView> {
    return this.settings.get(scope);
  }

  @Put('settings')
  saveSettings(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(organizationSettingsUpsertSchema))
    body: OrganizationSettingsUpsertInput,
  ): Promise<OrganizationSettingsView> {
    return this.settings.save(scope, body);
  }

  @Put('overrides')
  putOverride(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(organizationOverrideInputSchema)) body: OrganizationOverride,
  ): Promise<OrganizationResponse> {
    return this.org.putOverride(scope, body);
  }

  @Delete('overrides')
  deleteOverride(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(organizationOverrideDeleteQuerySchema))
    query: OrganizationOverrideDeleteQuery,
  ): Promise<OrganizationResponse> {
    return this.org.deleteOverride(scope, query);
  }

  @Post('save')
  @HttpCode(HttpStatus.CREATED)
  save(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(organizationSaveSchema)) body: OrganizationSaveInput,
  ): Promise<{ savedAt: string }> {
    return this.saver.save(scope, body.station);
  }

  @Get('minutes/data')
  @AllowPreviousYear()
  getMinutesData(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQuery,
  ): Promise<{ minutes: OrganizationMinutesView }> {
    return this.documents.getMinutesData(scope, query.station);
  }

  @Get('group-request/data')
  @AllowPreviousYear()
  getGroupRequestData(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQuery,
  ): Promise<{ request: GroupRequestView }> {
    return this.documents.getGroupRequestData(scope, query.station);
  }

  @Get('export.xlsx')
  @AllowPreviousYear()
  async exportXlsx(
    @Scope() scope: OwnerScope,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQuery,
    @Res() res: Response,
  ): Promise<void> {
    const buffer = await this.exporter.exportXlsx(scope, query.station);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="organization-${query.station}.xlsx"`,
    );
    res.send(buffer);
  }

  @Post('groups')
  @HttpCode(HttpStatus.CREATED)
  acceptGroup(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(organizationGroupSchema)) body: OrganizationGroupInput,
  ): Promise<GroupView> {
    return this.actions.acceptGroup(scope, body.station, body.ruleId);
  }

  @Post('interviews')
  async planInterview(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(organizationInterviewSchema)) body: OrganizationInterviewInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<InterviewView> {
    const { view, created } = await this.actions.planInterview(scope, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return view;
  }

  @Post('follow-ups')
  async createFollowUp(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(organizationFollowUpSchema)) body: OrganizationFollowUpInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<FollowUpRow> {
    const { view, created } = await this.actions.createFollowUp(scope, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return view;
  }
}
