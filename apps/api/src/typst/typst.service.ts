import { existsSync } from 'node:fs';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type GenericTypstRenderRequest,
  type RenderedDocumentView,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { ProfileService } from '../profile/profile.service';
import { SupersededError, TypstRenderer, type CompileOutput } from './typst-renderer';

const PACKAGE_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_TEMPLATES_DIR = path.join(PACKAGE_ROOT, 'src/typst/templates');
const MAX_DATA_BYTES = 500_000;

@Injectable()
export class TypstService {
  constructor(
    private readonly renderer: TypstRenderer,
    private readonly profile: ProfileService,
  ) {}

  async render(scope: OwnerScope, req: GenericTypstRenderRequest): Promise<RenderedDocumentView> {
    const output = await this.compileTemplate(scope, req, false);
    return {
      pages: output.pages,
      pageSize: output.pageSize,
      fields: output.fields,
      defaults: output.defaults ?? {},
      ...(output.sections ? { sections: output.sections } : {}),
      ...(output.tables ? { tables: output.tables } : {}),
    };
  }

  async pdf(
    scope: OwnerScope,
    req: GenericTypstRenderRequest,
  ): Promise<{ bytes: Buffer; filename: string }> {
    const output = await this.compileTemplate(scope, req, true);
    if (!output.pdf) throw new AppError(ErrorCode.RENDER_FAILED);
    return { bytes: output.pdf, filename: `${req.template}.pdf` };
  }

  private async compileTemplate(
    scope: OwnerScope,
    req: GenericTypstRenderRequest,
    pdf: boolean,
  ): Promise<CompileOutput> {
    const templateFile = `${req.template}.typ`;
    if (!existsSync(path.join(DEFAULT_TEMPLATES_DIR, templateFile))) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const serialized = JSON.stringify(req.data ?? {});
    if (serialized.length > MAX_DATA_BYTES) {
      throw new AppError(ErrorCode.VALIDATION);
    }

    const [header, adviserName] = await Promise.all([
      this.profile.getPrintHeader(scope.adviserId, scope.yearId),
      this.profile.getAdviserName(scope.adviserId),
    ]);
    const raw = req.data ?? {};
    const baseData: Record<string, unknown> = Array.isArray(raw)
      ? { items: raw }
      : typeof raw === 'object' && raw !== null
        ? { ...(raw as Record<string, unknown>) }
        : {};
    const existingHeader =
      typeof baseData.header === 'object' && baseData.header !== null
        ? (baseData.header as Record<string, unknown>)
        : {};
    const enrichedData = {
      ...baseData,
      header: {
        ...header,
        ...(adviserName ? { adviserName } : {}),
        ...existingHeader,
      },
    };

    const key = `${scope.adviserId}:generic-${pdf ? 'pdf' : 'render'}`;
    try {
      return await this.renderer.compile({
        key,
        template: templateFile,
        data: { data: enrichedData, edits: req.edits },
        pdf,
      });
    } catch (err) {
      if (err instanceof SupersededError) throw new AppError(ErrorCode.CONFLICT);
      throw err;
    }
  }
}
