import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  HANDLED_STATE_LABELS,
  PROGRESSIVE_PLACEMENT_OUTCOME_AR,
  PROGRESSIVE_STATION_AR,
  PROGRESSIVE_STATUS_AR,
  type ProgressiveOverview,
  type ProgressiveStation,
  type ProgressiveStudentRow,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { ProfileService } from '../../profile/profile.service';
import { PrintLogoService } from '../../typst/print-logo.service';
import { SupersededError, TypstRenderer } from '../../typst/typst-renderer';
import { ProgressiveRepository } from './progressive.repository';

export interface ProgressiveMinutesView {
  station: ProgressiveStation;
  stationLabelAr: string;
  finalizedAt: string;
  overview: ProgressiveOverview | null;
  movement: Array<{ fromNameAr: string | null; toNameAr: string | null; count: number }>;
  signals: Array<{
    diagnosisTitleAr: string;
    students: Array<{
      nameAr: string;
      classCode: string;
      whyAr: string;
      handledAr: string;
    }>;
  }>;
  warnings: string[];
}

export interface ProgressiveCardStudentData {
  studentId: number;
  nameAr: string;
  classCode: string;
  levelCode: string;
  generalAverage: number | null;
  prevGeneralAverage: number | null;
  wishes: Array<{
    rank: number;
    optionNameAr: string;
    prevProfile: number | null;
    currentProfile: number | null;
    delta: number | null;
    threshold: number | null;
  }>;
  wishChanges: Array<{
    date: string;
    summaryAr: string;
    reasonAr: string | null;
  }>;
  currentProposalAr: string;
  prevProposalAr: string | null;
  currentPlacementAr: string;
  prevPlacementAr: string | null;
  findings: Array<{
    diagnosisTitleAr: string;
    whyAr: string;
    handledAr: string;
  }>;
  noteAr: string;
}

export interface ProgressiveCardsData {
  station: ProgressiveStation;
  stationLabelAr: string;
  finalizedAt: string;
  classId: number;
  students: ProgressiveCardStudentData[];
}

@Injectable()
export class ProgressiveDocumentsService {
  constructor(
    private readonly repo: ProgressiveRepository,
    private readonly profile: ProfileService,
    private readonly logos: PrintLogoService,
    private readonly renderer: TypstRenderer,
  ) {}

  async getMinutesData(
    scope: OwnerScope,
    station: ProgressiveStation,
  ): Promise<{ minutes: ProgressiveMinutesView }> {
    const latest = await this.repo.findLatestHistory(this.repo.executor, scope, station);
    if (!latest) throw new AppError(ErrorCode.CONFLICT, { field: 'station' });

    const studentById = new Map(latest.result.students.map((s) => [s.studentId, s]));
    const signalsMap = new Map<
      number,
      {
        diagnosisTitleAr: string;
        students: Array<{ nameAr: string; classCode: string; whyAr: string; handledAr: string }>;
      }
    >();

    for (const f of latest.result.findings) {
      if (f.target.kind !== 'STUDENT') continue;
      const sid = Number(f.target.id);
      const st = studentById.get(sid);
      if (!st) continue;
      const handledState = latest.handled[`${sid}:${f.diagnosis.id}`] ?? 'NOT_HANDLED';
      const entry = signalsMap.get(f.diagnosis.id) ?? {
        diagnosisTitleAr: f.diagnosis.titleAr,
        students: [],
      };
      entry.students.push({
        nameAr: st.nameAr,
        classCode: st.classCode,
        whyAr: f.whyAr,
        handledAr: HANDLED_STATE_LABELS[handledState],
      });
      signalsMap.set(f.diagnosis.id, entry);
    }

    return {
      minutes: {
        station,
        stationLabelAr: PROGRESSIVE_STATION_AR[station],
        finalizedAt: latest.finalizedAt.toISOString(),
        overview: latest.result.overview,
        movement: station === 'T1T2' ? latest.result.movement : [],
        signals: [...signalsMap.values()],
        warnings: latest.result.warnings,
      },
    };
  }

  async minutesPdf(
    scope: OwnerScope,
    station: ProgressiveStation,
  ): Promise<{ bytes: Buffer; filename: string }> {
    const { minutes } = await this.getMinutesData(scope, station);
    const [header, adviserName, logo] = await Promise.all([
      this.profile.getPrintHeader(scope.adviserId, scope.yearId),
      this.profile.getAdviserName(scope.adviserId),
      this.logos.forAdviser(scope.adviserId),
    ]);

    const data = {
      header: {
        ...header,
        documentTitle: 'محضر التوجيه التدريجي',
        ...(adviserName ? { adviserName } : {}),
      },
      minutes,
    };

    try {
      const output = await this.renderer.compile({
        key: `${scope.adviserId}:progressive-orientation-minutes:${station}:pdf`,
        template: 'progressive-orientation-minutes.typ',
        data: { data, edits: {} },
        pdf: true,
        ...(logo ? { logo } : {}),
      });
      if (!output.pdf) throw new AppError(ErrorCode.RENDER_FAILED);
      return { bytes: output.pdf, filename: `progressive-orientation-minutes-${station}.pdf` };
    } catch (err) {
      if (err instanceof SupersededError) throw new AppError(ErrorCode.CONFLICT);
      throw err;
    }
  }

  async getCardsData(
    scope: OwnerScope,
    station: ProgressiveStation,
    classId: number,
  ): Promise<ProgressiveCardsData> {
    const latest = await this.repo.findLatestHistory(this.repo.executor, scope, station);
    if (!latest) throw new AppError(ErrorCode.CONFLICT, { field: 'station' });

    const classStudents = latest.result.students
      .filter((s) => s.classId === classId)
      .sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar') || a.studentId - b.studentId);
    if (classStudents.length === 0) {
      throw new AppError(ErrorCode.NOT_FOUND, { field: 'classId' });
    }

    const noteByStudent = new Map(latest.notes.map((n) => [n.studentId, n.noteAr]));
    const optionNameById = new Map<number, string>();
    for (const opt of latest.inputs.current.options) {
      optionNameById.set(opt.id, opt.nameAr);
    }

    const toCard = (s: ProgressiveStudentRow): ProgressiveCardStudentData => {
      const findings = latest.result.findings
        .filter((f) => f.target.kind === 'STUDENT' && Number(f.target.id) === s.studentId)
        .map((f) => ({
          diagnosisTitleAr: f.diagnosis.titleAr,
          whyAr: f.whyAr,
          handledAr:
            HANDLED_STATE_LABELS[
              latest.handled[`${s.studentId}:${f.diagnosis.id}`] ?? 'NOT_HANDLED'
            ],
        }));

      return {
        studentId: s.studentId,
        nameAr: s.nameAr,
        classCode: s.classCode,
        levelCode: s.levelCode,
        generalAverage: s.current.generalAverage,
        prevGeneralAverage: s.previous ? s.previous.generalAverage : null,
        wishes: s.current.wishes.map((w) => ({
          rank: w.rank,
          optionNameAr: w.optionNameAr,
          prevProfile: s.previous ? (s.previous.profileAverages[w.optionId] ?? null) : null,
          currentProfile: w.profileAverage,
          delta: s.previous ? (s.metrics.wishProfileDeltas[w.rank] ?? null) : null,
          threshold: w.threshold,
        })),
        wishChanges: s.wishChanges.map((c) => ({
          date: c.changedAt.slice(0, 10),
          summaryAr:
            c.after.length > 0
              ? c.after
                  .map((a) => `ر${a.rank} ${optionNameById.get(a.optionId) ?? String(a.optionId)}`)
                  .join('، ')
              : 'بدون رغبات',
          reasonAr: c.reasonAr,
        })),
        currentProposalAr: `${PROGRESSIVE_STATUS_AR[s.current.status]} — ${s.current.proposedOptionNameAr ?? 'بلا اقتراح'}`,
        prevProposalAr: s.previous
          ? `${PROGRESSIVE_STATUS_AR[s.previous.status]} — ${s.previous.proposedOptionNameAr ?? 'بلا اقتراح'}`
          : null,
        currentPlacementAr:
          s.current.placedOptionNameAr ?? PROGRESSIVE_PLACEMENT_OUTCOME_AR[s.current.placementOutcome],
        prevPlacementAr: s.previous
          ? (s.previous.placedOptionNameAr ?? PROGRESSIVE_PLACEMENT_OUTCOME_AR[s.previous.placementOutcome])
          : null,
        findings,
        noteAr: noteByStudent.get(s.studentId) ?? '',
      };
    };

    return {
      station,
      stationLabelAr: PROGRESSIVE_STATION_AR[station],
      finalizedAt: latest.finalizedAt.toISOString(),
      classId,
      students: classStudents.map(toCard),
    };
  }

  async cardsPdf(
    scope: OwnerScope,
    station: ProgressiveStation,
    classId: number,
  ): Promise<{ bytes: Buffer; filename: string }> {
    const cards = await this.getCardsData(scope, station, classId);
    const [header, adviserName, logo] = await Promise.all([
      this.profile.getPrintHeader(scope.adviserId, scope.yearId),
      this.profile.getAdviserName(scope.adviserId),
      this.logos.forAdviser(scope.adviserId),
    ]);

    const data = {
      header: {
        ...header,
        documentTitle: 'بطاقة مسار التوجيه',
        ...(adviserName ? { adviserName } : {}),
      },
      cards,
    };

    try {
      const output = await this.renderer.compile({
        key: `${scope.adviserId}:progressive-orientation-card:${station}:${classId}:pdf`,
        template: 'progressive-orientation-card.typ',
        data: { data, edits: {} },
        pdf: true,
        ...(logo ? { logo } : {}),
      });
      if (!output.pdf) throw new AppError(ErrorCode.RENDER_FAILED);
      return { bytes: output.pdf, filename: `progressive-cards-${station}-${classId}.pdf` };
    } catch (err) {
      if (err instanceof SupersededError) throw new AppError(ErrorCode.CONFLICT);
      throw err;
    }
  }
}
