import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  type OrganizationResult,
  type OrganizationStation,
  PROMOTION_STATUS_AR,
} from '@oriachad/shared';
import ExcelJS from 'exceljs';
import type { OwnerScope } from '../../access/scope';
import { OrganizationRepository } from './organization.repository';
import { OrganizationService } from './organization.service';

const round1 = (v: number | null) => (v === null ? '—' : Number(v.toFixed(1)));
const round2 = (v: number | null) => (v === null ? '—' : Number(v.toFixed(2)));

function addSheet(
  wb: ExcelJS.Workbook,
  name: string,
  headers: string[],
  rows: Array<Array<string | number>>,
) {
  const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true }] });
  const headerRow = ws.addRow(headers);
  headerRow.font = { bold: true };
  for (const r of rows) ws.addRow(r);
  ws.columns.forEach((col) => {
    col.width = 18;
  });
}

@Injectable()
export class OrganizationExportService {
  constructor(
    private readonly repo: OrganizationRepository,
    private readonly org: OrganizationService,
  ) {}

  async exportXlsx(scope: OwnerScope, station: OrganizationStation): Promise<Buffer> {
    const result = await this.loadResult(scope, station);
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Oriachad';

    addSheet(
      wb,
      'التنظيم التربوي',
      [
        'المستوى / الشعبة',
        'المسجلون',
        'ناجح',
        'معيد',
        'متسرب',
        'غير مصنَّف',
        'مغادرون بالنجاح',
        'قادمون من الأدنى',
        'وافدون',
        'محوَّلون',
        'تعداد السنة القادمة',
        'الأفواج اللازمة',
        'متوسط الفوج',
        'الحالية',
        'المعتمدة',
        'عجز / فائض',
        'أفواج جديدة مقترحة',
      ],
      result.rows.map((r) => [
        r.row.labelAr,
        r.counts.registered,
        r.counts.pass,
        r.counts.repeat,
        r.counts.leave,
        r.counts.unknown,
        r.counts.leavingWithPass,
        r.counts.fromBelow,
        r.counts.arrivals,
        r.counts.transfersOut,
        r.counts.headcount,
        r.groups.groupsNeeded,
        round1(r.groups.averagePerGroup),
        r.groups.currentGroups,
        r.groups.approvedGroups,
        r.groups.difference,
        r.groups.keptNew,
      ]),
    );

    addSheet(
      wb,
      'التلاميذ',
      ['الاسم واللقب', 'القسم', 'المعدل', 'السن', 'الإعادات', 'الوضعية', 'السبب'],
      result.students.map((s) => [
        s.nameAr,
        s.classCode,
        round2(s.average),
        s.age,
        s.repeatCount,
        PROMOTION_STATUS_AR[s.status],
        s.whyAr,
      ]),
    );

    const rowLabel = new Map(result.rows.map((r) => [r.row.key, r.row.labelAr]));
    const flowRows: Array<Array<string | number>> = [];
    for (const f of result.flows) {
      for (const t of f.to) {
        flowRows.push([
          rowLabel.get(f.from) ?? f.from,
          f.passers,
          rowLabel.get(t.key) ?? t.key,
          `${round1(t.ratePct)}%`,
          t.count,
        ]);
      }
    }
    addSheet(wb, 'التدفقات', ['المصدر', 'الناجحون', 'الوجهة', 'النسبة', 'العدد'], flowRows);

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  private async loadResult(
    scope: OwnerScope,
    station: OrganizationStation,
  ): Promise<OrganizationResult> {
    if (scope.readOnly) {
      const snap = await this.repo.loadSnapshot(this.repo.executor, scope, station);
      if (!snap) throw new AppError(ErrorCode.NOT_FOUND);
      return snap.payload.result;
    }
    const { response } = await this.org.compute(scope, station, true);
    if (!response.result) throw new AppError(ErrorCode.CONFLICT);
    return response.result;
  }
}
