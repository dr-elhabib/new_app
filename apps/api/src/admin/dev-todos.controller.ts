/// <reference types="multer" />
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  AppError,
  type AuthPrincipal,
  type DevTodoCommentCreateInput,
  type DevTodoCreateInput,
  type DevTodoDetailView,
  type DevTodoListQueryInput,
  type DevTodoListResponse,
  type DevTodoSpawnBugInput,
  type DevTodoStatusCreateInput,
  type DevTodoStatusUpdateInput,
  type DevTodoStatusView,
  type DevTodoTransitionInput,
  type DevTodoUpdateInput,
  ErrorCode,
  UserRole,
  devTodoCommentCreateSchema,
  devTodoCreateSchema,
  devTodoListQuerySchema,
  devTodoSpawnBugSchema,
  devTodoStatusCreateSchema,
  devTodoStatusUpdateSchema,
  devTodoTransitionSchema,
  devTodoUpdateSchema,
} from '@oriachad/shared';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { loadEnv } from '../config/env';
import { DevTodosAdminService } from './dev-todos.service';

@Roles(UserRole.ADMIN)
@Controller('admin/dev-todos')
export class DevTodosAdminController {
  private readonly env = loadEnv();

  constructor(private readonly service: DevTodosAdminService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(devTodoListQuerySchema)) query: DevTodoListQueryInput,
  ): Promise<DevTodoListResponse> {
    return this.service.list(query);
  }

  @Get('statuses')
  listStatuses(): Promise<DevTodoStatusView[]> {
    return this.service.listStatuses();
  }

  @Post('statuses')
  @HttpCode(HttpStatus.CREATED)
  createStatus(
    @Body(new ZodValidationPipe(devTodoStatusCreateSchema)) body: DevTodoStatusCreateInput,
  ): Promise<DevTodoStatusView> {
    return this.service.createStatus(body);
  }

  @Patch('statuses/:statusId')
  updateStatus(
    @Param('statusId', ParseIntPipe) statusId: number,
    @Body(new ZodValidationPipe(devTodoStatusUpdateSchema)) body: DevTodoStatusUpdateInput,
  ): Promise<DevTodoStatusView> {
    return this.service.updateStatus(statusId, body);
  }

  @Delete('statuses/:statusId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteStatus(@Param('statusId', ParseIntPipe) statusId: number): Promise<void> {
    await this.service.deleteStatus(statusId);
  }

  @Get(':id')
  getById(@Param('id', ParseIntPipe) id: number): Promise<DevTodoDetailView> {
    return this.service.getById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(devTodoCreateSchema)) body: DevTodoCreateInput,
  ): Promise<DevTodoDetailView> {
    return this.service.create(actor.userId, body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(devTodoUpdateSchema)) body: DevTodoUpdateInput,
  ): Promise<DevTodoDetailView> {
    return this.service.update(id, body);
  }

  @Post(':id/transition')
  @HttpCode(HttpStatus.OK)
  transition(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(devTodoTransitionSchema)) body: DevTodoTransitionInput,
  ): Promise<DevTodoDetailView> {
    return this.service.transition(id, actor.userId, body);
  }

  @Post(':id/bugs')
  @HttpCode(HttpStatus.CREATED)
  spawnBug(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(devTodoSpawnBugSchema)) body: DevTodoSpawnBugInput,
  ): Promise<DevTodoDetailView> {
    return this.service.spawnBug(id, actor.userId, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.service.remove(id);
  }

  @Post(':id/comments')
  @HttpCode(HttpStatus.CREATED)
  addComment(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(devTodoCommentCreateSchema)) body: DevTodoCommentCreateInput,
  ): Promise<DevTodoDetailView> {
    return this.service.addComment(id, actor.userId, body);
  }

  @Delete(':id/comments/:commentId')
  removeComment(
    @Param('id', ParseIntPipe) id: number,
    @Param('commentId', ParseIntPipe) commentId: number,
  ): Promise<DevTodoDetailView> {
    return this.service.removeComment(id, commentId);
  }

  @Post(':id/attachments')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: loadEnv().MAX_UPLOAD_BYTES + 1 },
    }),
  )
  addAttachment(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthPrincipal,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<DevTodoDetailView> {
    if (!file) {
      throw new AppError(ErrorCode.VALIDATION, { details: { file: 'is required' } });
    }
    if (file.size > this.env.MAX_UPLOAD_BYTES) {
      throw new AppError(ErrorCode.UPLOAD_TOO_LARGE);
    }

    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    return this.service.addAttachment(id, actor, {
      buffer: file.buffer,
      originalName,
    });
  }

  @Get(':id/attachments/:attachmentId/download')
  async downloadAttachment(
    @Param('id', ParseIntPipe) id: number,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @Query('inline') inline: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { meta, stream } = await this.service.openAttachment(id, attachmentId);
    const encodedName = encodeURIComponent(meta.originalName);
    const disposition = inline === '1' || inline === 'true' ? 'inline' : 'attachment';

    res.setHeader('Content-Type', meta.mime);
    res.setHeader('Content-Length', meta.sizeBytes);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodedName}`);

    stream.pipe(res);
  }

  @Delete(':id/attachments/:attachmentId')
  removeAttachment(
    @Param('id', ParseIntPipe) id: number,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
  ): Promise<DevTodoDetailView> {
    return this.service.removeAttachment(id, attachmentId);
  }
}
