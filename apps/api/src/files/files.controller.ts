/// <reference types="multer" />
import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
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
  ErrorCode,
  FileKind,
  type StoredFile,
  UserRole,
} from '@oriachad/shared';
import type { Response } from 'express';
import { AllowInactive, CurrentUser, Roles } from '../access/decorators';
import { loadEnv } from '../config/env';
import { FilesService } from './files.service';

@Controller('files')
export class FilesController {
  private readonly env = loadEnv();

  constructor(private readonly filesService: FilesService) {}

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @AllowInactive()
  @Post()
  @HttpCode(201)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: loadEnv().MAX_UPLOAD_BYTES + 1 },
    }),
  )
  async upload(
    @CurrentUser() principal: AuthPrincipal,
    @Query('kind') kind: string,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<StoredFile> {
    if (!file) {
      throw new AppError(ErrorCode.VALIDATION, { details: { file: 'is required' } });
    }

    if (file.size > this.env.MAX_UPLOAD_BYTES) {
      throw new AppError(ErrorCode.UPLOAD_TOO_LARGE);
    }

    if (!kind || !Object.values(FileKind).includes(kind as FileKind)) {
      throw new AppError(ErrorCode.VALIDATION, { details: { kind: 'invalid kind' } });
    }

    // Latin1-to-UTF8 fix for multipart header encoding in Express/Multer
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');

    return this.filesService.save(principal, kind as FileKind, {
      buffer: file.buffer,
      originalName,
    });
  }

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @AllowInactive()
  @Get(':id')
  async download(
    @CurrentUser() principal: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Query('inline') inline: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { meta, stream } = await this.filesService.open(principal, id);
    const encodedName = encodeURIComponent(meta.originalName);
    const disposition = inline === '1' || inline === 'true' ? 'inline' : 'attachment';

    res.setHeader('Content-Type', meta.mime);
    res.setHeader('Content-Length', meta.sizeBytes);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodedName}`);

    stream.pipe(res);
  }
}
