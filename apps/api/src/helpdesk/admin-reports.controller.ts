/// <reference types="multer" />
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  type AuthPrincipal,
  type HelpdeskAdminReportListQueryInput,
  helpdeskAdminReportListQuerySchema,
  type HelpdeskAfterQueryInput,
  helpdeskAfterQuerySchema,
  type HelpdeskMessageCreateInput,
  helpdeskMessageCreateSchema,
  type HelpdeskMessageView,
  type HelpdeskReportDetailView,
  type HelpdeskReportListResponse,
  UserRole,
} from '@oriachad/shared';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { loadEnv } from '../config/env';
import type { FileUploadInput } from '../files/files.service';
import { HelpdeskReportsService } from './reports.service';

function toUploadInput(file: Express.Multer.File): FileUploadInput {
  return {
    buffer: file.buffer,
    originalName: Buffer.from(file.originalname, 'latin1').toString('utf8'),
  };
}

@Roles(UserRole.ADMIN)
@Controller('admin/helpdesk/reports')
export class HelpdeskAdminReportsController {
  constructor(private readonly service: HelpdeskReportsService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(helpdeskAdminReportListQuerySchema))
    query: HelpdeskAdminReportListQueryInput,
  ): Promise<HelpdeskReportListResponse> {
    return this.service.listForAdmin(query);
  }

  @Get(':id')
  get(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<HelpdeskReportDetailView> {
    return this.service.getForAdmin(admin, id);
  }

  @Get(':id/messages')
  messages(
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodValidationPipe(helpdeskAfterQuerySchema)) query: HelpdeskAfterQueryInput,
  ): Promise<HelpdeskMessageView[]> {
    return this.service.messagesAfterForAdmin(id, query.after);
  }

  @Post(':id/messages')
  @HttpCode(201)
  @UseInterceptors(
    FilesInterceptor('images', 3, {
      limits: { fileSize: loadEnv().MAX_UPLOAD_BYTES + 1 },
    }),
  )
  postMessage(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(helpdeskMessageCreateSchema)) body: HelpdeskMessageCreateInput,
    @UploadedFiles() files?: Express.Multer.File[],
  ): Promise<HelpdeskMessageView> {
    return this.service.postSupportMessage(
      admin,
      id,
      body,
      (files ?? []).map(toUploadInput),
    );
  }

  @Post(':id/solve')
  @HttpCode(200)
  solve(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<HelpdeskReportDetailView> {
    return this.service.solveForAdmin(admin, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  reopen(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<HelpdeskReportDetailView> {
    return this.service.reopenForAdmin(admin, id);
  }

  @Post(':id/archive')
  @HttpCode(200)
  archive(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<HelpdeskReportDetailView> {
    return this.service.setArchived(admin, id, true);
  }

  @Post(':id/unarchive')
  @HttpCode(200)
  unarchive(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<HelpdeskReportDetailView> {
    return this.service.setArchived(admin, id, false);
  }

  @Post(':id/dev-todo')
  @HttpCode(201)
  createDevTodo(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<HelpdeskReportDetailView> {
    return this.service.createDevTodo(admin, id);
  }

  @Get(':id/files/:fileId')
  async downloadFile(
    @CurrentUser() admin: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Param('fileId', ParseIntPipe) fileId: number,
    @Query('inline') inline: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { meta, stream } = await this.service.openFileForAdmin(admin, id, fileId);
    const encodedName = encodeURIComponent(meta.originalName);
    const disposition = inline === '1' || inline === 'true' ? 'inline' : 'attachment';

    res.setHeader('Content-Type', meta.mime);
    res.setHeader('Content-Length', meta.sizeBytes);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodedName}`);

    stream.pipe(res);
  }
}
