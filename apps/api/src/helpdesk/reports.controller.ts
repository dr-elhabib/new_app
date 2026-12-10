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
import { FileFieldsInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  AppError,
  type AuthPrincipal,
  ErrorCode,
  type HelpdeskAfterQueryInput,
  helpdeskAfterQuerySchema,
  type HelpdeskConfigView,
  type HelpdeskMessageCreateInput,
  helpdeskMessageCreateSchema,
  type HelpdeskMessageView,
  type HelpdeskReportCreateInput,
  helpdeskReportCreateSchema,
  type HelpdeskReportDetailView,
  type HelpdeskReportListQueryInput,
  helpdeskReportListQuerySchema,
  type HelpdeskReportListResponse,
  UserRole,
} from '@oriachad/shared';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { loadEnv } from '../config/env';
import type { FileUploadInput } from '../files/files.service';
import { HelpdeskConfig } from './helpdesk-config';
import { HelpdeskReportsService } from './reports.service';

function toUploadInput(file: Express.Multer.File): FileUploadInput {
  return {
    buffer: file.buffer,
    originalName: Buffer.from(file.originalname, 'latin1').toString('utf8'),
  };
}

@Roles(UserRole.ADVISER)
@Controller('helpdesk')
export class HelpdeskReportsController {
  constructor(
    private readonly service: HelpdeskReportsService,
    private readonly config: HelpdeskConfig,
  ) {}

  @Get('config')
  getConfig(): HelpdeskConfigView {
    return { captureLevel: this.config.captureLevel };
  }

  @Post('reports')
  @HttpCode(201)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'snapshot', maxCount: 1 },
        { name: 'screenshot', maxCount: 1 },
      ],
      { limits: { fileSize: loadEnv().MAX_UPLOAD_BYTES + 1 } },
    ),
  )
  create(
    @CurrentUser() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(helpdeskReportCreateSchema)) body: HelpdeskReportCreateInput,
    @UploadedFiles()
    files?: {
      snapshot?: Express.Multer.File[];
      screenshot?: Express.Multer.File[];
    },
  ): Promise<HelpdeskReportDetailView> {
    const snapshot = files?.snapshot?.[0];
    if (!snapshot) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'snapshot' });
    }
    const screenshot = files?.screenshot?.[0] ?? null;
    return this.service.create(
      principal,
      body,
      snapshot.buffer,
      screenshot ? toUploadInput(screenshot) : null,
    );
  }

  @Get('reports')
  list(
    @CurrentUser() principal: AuthPrincipal,
    @Query(new ZodValidationPipe(helpdeskReportListQuerySchema))
    query: HelpdeskReportListQueryInput,
  ): Promise<HelpdeskReportListResponse> {
    return this.service.listOwn(principal, query);
  }

  @Get('reports/:id')
  get(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<HelpdeskReportDetailView> {
    return this.service.getOwn(principal, id);
  }

  @Get('reports/:id/messages')
  messages(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodValidationPipe(helpdeskAfterQuerySchema)) query: HelpdeskAfterQueryInput,
  ): Promise<HelpdeskMessageView[]> {
    return this.service.messagesAfter(principal, id, query.after);
  }

  @Post('reports/:id/messages')
  @HttpCode(201)
  @UseInterceptors(
    FilesInterceptor('images', 3, {
      limits: { fileSize: loadEnv().MAX_UPLOAD_BYTES + 1 },
    }),
  )
  postMessage(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(helpdeskMessageCreateSchema)) body: HelpdeskMessageCreateInput,
    @UploadedFiles() files?: Express.Multer.File[],
  ): Promise<HelpdeskMessageView> {
    return this.service.postAdviserMessage(
      principal,
      id,
      body,
      (files ?? []).map(toUploadInput),
    );
  }

  @Get('reports/:id/files/:fileId')
  async downloadFile(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Param('fileId', ParseIntPipe) fileId: number,
    @Query('inline') inline: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { meta, stream } = await this.service.openOwnFile(principal, id, fileId);
    const encodedName = encodeURIComponent(meta.originalName);
    const disposition = inline === '1' || inline === 'true' ? 'inline' : 'attachment';

    res.setHeader('Content-Type', meta.mime);
    res.setHeader('Content-Length', meta.sizeBytes);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodedName}`);

    stream.pipe(res);
  }
}
