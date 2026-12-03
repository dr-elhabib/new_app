import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type GroupStats, TERM_KEY_AR, type TermAnalysisResult, type TermKey } from '@oriachad/shared';
import ExcelJS from 'exceljs';
import type { OwnerScope } from '../../access/scope';
import { TermAnalysisRepository } from './term-analysis.repository';
import { TermAnalysisService } from './term-analysis.service';

const round2 = (v: number | null) => (v === null ? '—' : Number(v.toFixed(2)));
const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);

function addSheet(wb: ExcelJS.Workbook, name: string, headers: string[], rows: Array<Array<string | number>>) {
  const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true }] });
  const headerRow = ws.addRow(headers);
  headerRow.font = { bold: true };
  for (const r of rows) ws.addRow(r);
  ws.columns.forEach((col) => {
    col.width = 18;
  });
}

/** Builds an RTL `.xlsx` workbook of the term's analysis tables for the teachers' council (spec §4.7). */
@Injectable()
export class TermAnalysisExportService {
  constructor(
    private readonly repo: TermAnalysisRepository,
    private readonly termAnalysis: TermAnalysisService,
  ) {}

  async exportXlsx(scope: OwnerScope, term: TermKey): Promise<Buffer> {
    const result = await this.loadResult(scope, term);
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Oriachad';

    const estRows: Array<Array<string | number>> = [
      this.groupRow(`المؤسسة (${TERM_KEY_AR[term]})`, '—', result.establishment),
      this.groupRow('الذكور', '—', result.establishment.byGender.M),
      this.groupRow('الإناث', '—', result.establishment.byGender.F),
      ...result.levels.map((l) => this.groupRow(l.levelCode, '—', l)),
    ];
    addSheet(wb, 'الملخص والمستويات', ['الفئة', 'الرتبة', 'التعداد', 'بمعدل', 'المعدل', 'نسبة النجاح', 'أقل من 10', 'المعيدون', 'أعلى', 'أدنى'], estRows);

    addSheet(
      wb,
      'الأقسام',
      ['القسم', 'المستوى', 'الرتبة', 'التعداد', 'بمعدل', 'المعدل', 'نسبة النجاح', 'أقل من 10', 'المعيدون', 'أعلى', 'أدنى'],
      result.classes.map((c) => [
        c.code,
        c.levelCode,
        c.rankInLevel ?? '—',
        c.headcount,
        c.withAverage,
        round2(c.average),
        pct(c.passRate),
        c.below10Count,
        c.repeaters,
        round2(c.highest),
        round2(c.lowest),
      ]),
    );

    addSheet(
      wb,
      'المواد',
      ['المادة', 'المستوى', 'الرتبة', 'العدد', 'المتوسط', 'نسبة النجاح', 'التطور'],
      result.subjects.map((s) => [
        s.nameAr,
        s.levelCode ?? 'المؤسسة',
        s.rankInLevel ?? '—',
        s.count,
        round2(s.mean),
        pct(s.passRate),
        round2(s.progress),
      ]),
    );

    const classById = new Map(result.classes.map((c) => [c.classId, c.code]));
    addSheet(
      wb,
      'التلاميذ',
      ['الاسم واللقب', 'القسم', 'المعدل', 'التطور', 'رتبة القسم', 'رتبة المستوى', 'رتبة المؤسسة'],
      result.students.map((s) => [
        s.nameAr,
        classById.get(s.classId) ?? String(s.classId),
        round2(s.average),
        round2(s.progress),
        s.ranks.class ?? '—',
        s.ranks.level ?? '—',
        s.ranks.school ?? '—',
      ]),
    );

    addSheet(
      wb,
      'التشخيصات',
      ['التشخيص', 'الفئة', 'الهدف / التلميذ', 'السبب'],
      result.byDiagnosis.flatMap((g) => [
        ...g.students.map((s) => [g.diagnosis.titleAr, g.diagnosis.categoryAr, s.nameAr, s.whyAr.join(' | ')]),
        ...g.others.map((o) => [g.diagnosis.titleAr, g.diagnosis.categoryAr, o.target.labelAr, o.whyAr]),
      ]),
    );

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  private groupRow(label: string, rank: number | string, g: GroupStats): Array<string | number> {
    return [label, rank, g.headcount, g.withAverage, round2(g.average), pct(g.passRate), g.below10Count, g.repeaters, round2(g.highest), round2(g.lowest)];
  }

  private async loadResult(scope: OwnerScope, term: TermKey): Promise<TermAnalysisResult> {
    const snapshot = await this.repo.loadSnapshot(this.repo.executor, scope, term);
    if (snapshot) return snapshot.payload.result;
    if (scope.readOnly) throw new AppError(ErrorCode.NOT_FOUND);
    const { response } = await this.termAnalysis.compute(scope, term);
    if (!response.result) throw new AppError(ErrorCode.NOT_FOUND);
    return response.result;
  }
}
