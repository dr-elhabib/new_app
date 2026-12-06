import { Injectable } from '@nestjs/common';
import {
  AppError,
  buildPreOrientationMinutes,
  ErrorCode,
  type OrientationStation,
} from '@oriachad/shared';

export type PreOrientationMinutesView = ReturnType<typeof buildPreOrientationMinutes>;
import type { OwnerScope } from '../access/scope';
import { ProfileService } from '../profile/profile.service';
import { PrintLogoService } from '../typst/print-logo.service';
import { SupersededError, TypstRenderer } from '../typst/typst-renderer';
import { PreOrientationRepository } from './pre-orientation.repository';

/** The official minutes of a station, rendered from its latest finalized copy (never a working draft). */
@Injectable()
export class PreOrientationMinutesService {
  constructor(
    private readonly repo: PreOrientationRepository,
    private readonly profile: ProfileService,
    private readonly logos: PrintLogoService,
    private readonly renderer: TypstRenderer,
  ) {}

  /** Returns the minutes data of the station's latest finalized copy; 409 when never finalized. */
  async getData(scope: OwnerScope, station: OrientationStation): Promise<{ minutes: PreOrientationMinutesView }> {
    const latest = await this.repo.findLatestHistory(this.repo.executor, scope, station);
    if (!latest) throw new AppError(ErrorCode.CONFLICT, { field: 'station' });
    const minutes = buildPreOrientationMinutes({
      inputs: latest.inputs,
      result: latest.result,
      finalizedAt: latest.finalizedAt.toISOString(),
    });
    return { minutes };
  }

  /** 409 when the station was never finalized. */
  async pdf(scope: OwnerScope, station: OrientationStation): Promise<{ bytes: Buffer; filename: string }> {
    const latest = await this.repo.findLatestHistory(this.repo.executor, scope, station);
    if (!latest) throw new AppError(ErrorCode.CONFLICT, { field: 'station' });

    const [header, adviserName, logo] = await Promise.all([
      this.profile.getPrintHeader(scope.adviserId, scope.yearId),
      this.profile.getAdviserName(scope.adviserId),
      this.logos.forAdviser(scope.adviserId),
    ]);
    const minutes = buildPreOrientationMinutes({
      inputs: latest.inputs,
      result: latest.result,
      finalizedAt: latest.finalizedAt.toISOString(),
    });
    const data = {
      header: { ...header, documentTitle: 'محضر إجراء عملية التوجيه المسبق', ...(adviserName ? { adviserName } : {}) },
      minutes,
    };
    try {
      const output = await this.renderer.compile({
        key: `${scope.adviserId}:pre-orientation-minutes:${station}:pdf`,
        template: 'pre-orientation-minutes.typ',
        data: { data, edits: {} },
        pdf: true,
        ...(logo ? { logo } : {}),
      });
      if (!output.pdf) throw new AppError(ErrorCode.RENDER_FAILED);
      return { bytes: output.pdf, filename: `pre-orientation-minutes-${station}.pdf` };
    } catch (err) {
      if (err instanceof SupersededError) throw new AppError(ErrorCode.CONFLICT);
      throw err;
    }
  }
}
