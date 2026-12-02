import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type OfficialReportKind,
  type RenderReportRequest,
  type RenderedDocumentView,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { ProfileService } from '../profile/profile.service';
import { PrintLogoService } from '../typst/print-logo.service';
import { SupersededError, TypstRenderer, type CompileOutput } from '../typst/typst-renderer';
import { OfficialReportService } from './official-report.service';
import { OFFICIAL_REPORT_TITLES } from './report-labels';
import { applyOverrides, buildDefaults, type ReportDefaults } from './report-template-input';

@Injectable()
export class TypstReportService {
  constructor(
    private readonly officialReports: OfficialReportService,
    private readonly profile: ProfileService,
    private readonly renderer: TypstRenderer,
    private readonly logos: PrintLogoService,
  ) {}

  async render(
    scope: OwnerScope,
    kind: OfficialReportKind,
    req: RenderReportRequest,
  ): Promise<RenderedDocumentView> {
    const { defaults, output } = await this.compileReport(scope, kind, req, false);
    return {
      pages: output.pages,
      pageSize: output.pageSize,
      fields: output.fields,
      defaults: defaults.values,
    };
  }

  async pdf(
    scope: OwnerScope,
    kind: OfficialReportKind,
    req: RenderReportRequest,
  ): Promise<{ bytes: Buffer; filename: string }> {
    const { periodLabel, output } = await this.compileReport(scope, kind, req, true);
    if (!output.pdf) throw new AppError(ErrorCode.RENDER_FAILED);
    const safePeriod = periodLabel.replace(/[^a-zA-Z0-9_-]/g, '-');
    return {
      bytes: output.pdf,
      filename: `official-report-${kind}-${safePeriod}.pdf`,
    };
  }

  private async compileReport(
    scope: OwnerScope,
    kind: OfficialReportKind,
    req: RenderReportRequest,
    pdf: boolean,
  ): Promise<{ defaults: ReportDefaults; periodLabel: string; output: CompileOutput }> {
    const [view, tally, header, logo] = await Promise.all([
      this.officialReports.build(scope, kind, req.period),
      this.officialReports.tally(scope, kind, req.period),
      this.profile.getPrintHeader(scope.adviserId, scope.yearId),
      this.logos.forAdviser(scope.adviserId),
    ]);
    const defaults = buildDefaults(view, tally, { ...header, documentTitle: OFFICIAL_REPORT_TITLES[kind] }, kind);
    const input = applyOverrides(defaults, req.edits);
    // One latest-wins slot per adviser, report and output: open reports never cancel each other.
    const key = `${scope.adviserId}:official-report:${kind}:${view.period.label}:${pdf ? 'pdf' : 'render'}`;
    try {
      const output = await this.renderer.compile({
        key,
        template: 'official-report.typ',
        data: input,
        pdf,
        ...(logo ? { logo } : {}),
      });
      return { defaults, periodLabel: view.period.label, output };
    } catch (err) {
      if (err instanceof SupersededError) throw new AppError(ErrorCode.CONFLICT);
      throw err;
    }
  }
}
