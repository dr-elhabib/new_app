import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type GenericTypstRenderRequest,
  type RenderedDocumentView,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { ProfileService } from '../profile/profile.service';
import { PrintLogoService } from './print-logo.service';
import { templateData } from './template-data';
import { SupersededError, TypstRenderer, type CompileOutput } from './typst-renderer';

/**
 * The document templates the studio may ask for. Library files (`oria`, `doc-theme`) and the
 * official report (rendered from server data by the journal routes) are not among them.
 */
export const DOCUMENT_TEMPLATES: readonly string[] = [
  'analysis-card',
  'card-detail',
  'cards-index',
  'follow-up-detail',
  'follow-ups-report',
  'group-detail',
  'interview-detail',
  'interviews-report',
  'journal-daily',
  'organization-group-request',
  'organization-minutes',
  'past-schooling-report',
  'pre-orientation-minutes',
  'progressive-orientation-card',
  'progressive-orientation-minutes',
  'program-week',
  'program-year',
  'review-card',
  'stats-general',
  'stats-professors-list',
  'stats-professors-mains',
  'stats-students-list',
  'stats-students-mains',
  'task-report',
  'term-analysis-report',
];
const ALLOWED_TEMPLATES: ReadonlySet<string> = new Set(DOCUMENT_TEMPLATES);

/** The posted data's UTF-8 size cap; the route's JSON body limit (2 MiB) sits just above it. */
const MAX_DATA_BYTES = 2_000_000;

@Injectable()
export class TypstService {
  constructor(
    private readonly renderer: TypstRenderer,
    private readonly profile: ProfileService,
    private readonly logos: PrintLogoService,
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
    if (!ALLOWED_TEMPLATES.has(req.template)) throw new AppError(ErrorCode.NOT_FOUND);
    if (Buffer.byteLength(JSON.stringify(req.data ?? {}), 'utf8') > MAX_DATA_BYTES) {
      throw new AppError(ErrorCode.VALIDATION);
    }

    const [header, adviserName, logo] = await Promise.all([
      this.profile.getPrintHeader(scope.adviserId, scope.yearId),
      this.profile.getAdviserName(scope.adviserId),
      this.logos.forAdviser(scope.adviserId),
    ]);
    const data = templateData(req.data ?? {}, { header, adviserName });

    // One latest-wins slot per adviser, document and output: open documents never cancel each other.
    const key = `${scope.adviserId}:generic:${req.template}:${pdf ? 'pdf' : 'render'}`;
    try {
      return await this.renderer.compile({
        key,
        template: `${req.template}.typ`,
        data: { data, edits: req.edits },
        pdf,
        ...(logo ? { logo } : {}),
      });
    } catch (err) {
      if (err instanceof SupersededError) throw new AppError(ErrorCode.CONFLICT);
      throw err;
    }
  }
}
