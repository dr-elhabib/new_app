import { Body, Controller, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import {
  type GenericTypstRenderRequest,
  genericTypstRenderSchema,
  type RenderedDocumentView,
} from '@oriachad/shared';
import type { Response } from 'express';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TypstService } from './typst.service';

@AdviserScoped()
@Controller('typst')
export class TypstController {
  constructor(private readonly typst: TypstService) {}

  @Post('render')
  @AllowPreviousYear()
  @HttpCode(HttpStatus.OK)
  render(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(genericTypstRenderSchema)) body: GenericTypstRenderRequest,
  ): Promise<RenderedDocumentView> {
    return this.typst.render(scope, body);
  }

  @Post('pdf')
  @AllowPreviousYear()
  @HttpCode(HttpStatus.OK)
  async pdf(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(genericTypstRenderSchema)) body: GenericTypstRenderRequest,
    @Res() res: Response,
  ): Promise<void> {
    const { bytes, filename } = await this.typst.pdf(scope, body);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.send(bytes);
  }
}
