import {
  ErrorCode,
  SchoolType,
  type JournalReport,
  type OfficialReportView,
  type PrintHeader,
  type RichText,
} from '@oriachad/shared';
import { describe, expect, it, vi } from 'vitest';
import type { OwnerScope } from '../access/scope';
import type { ProfileService } from '../profile/profile.service';
import { PrintLogoService } from '../typst/print-logo.service';
import { SupersededError, type CompileOutput, type TypstRenderer } from '../typst/typst-renderer';
import type { OfficialReportService } from './official-report.service';
import { TypstReportService } from './typst-report.service';

const SCOPE: OwnerScope = { adviserId: 7, yearId: 2, readOnly: false };

const HEADER: PrintHeader = {
  wilaya: 'وهران',
  establishmentName: 'ثانوية باستور',
  schoolYearLabel: '2026/2027',
  documentTitle: '',
};

const VIEW: OfficialReportView = {
  kind: 'monthly',
  period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
  schoolType: SchoolType.SECONDARY,
  adviserName: 'سارة',
  sector: { levels: [] },
  information: { students: [], sessions: [] },
  guidance: [],
  care: {
    studentInterviews: [],
    parentInterviews: 0,
    followUps: [],
    repeaters: { total: 0, girls: 0 },
  },
  evaluation: { councils: [], otherActivities: [] },
};

const TALLY: JournalReport = {
  kind: 'monthly',
  period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
  rows: [{ activityType: 'COUNCIL', count: 4, beneficiaries: 0, minutes: 240 }],
  entries: [],
};

const plain = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];

function makeDeps(compileImpl: () => Promise<CompileOutput>) {
  const officialReports = {
    build: vi.fn().mockResolvedValue(VIEW),
    tally: vi.fn().mockResolvedValue(TALLY),
  } as unknown as OfficialReportService;
  const profile = { getPrintHeader: vi.fn().mockResolvedValue(HEADER) } as unknown as ProfileService;
  const renderer = { compile: vi.fn().mockImplementation(compileImpl) } as unknown as TypstRenderer;
  const logos = new PrintLogoService(
    { getLogoFileId: vi.fn(async (): Promise<number | null> => null) },
    { readOwnedImage: vi.fn(async () => null) },
  );
  const service = new TypstReportService(officialReports, profile, renderer, logos);
  return { service, officialReports, profile, renderer, logos };
}

describe('TypstReportService', () => {
  it('composes defaults + overrides, keys the job by adviser, report kind and period, and returns defaults', async () => {
    const compileOutput: CompileOutput = {
      pages: ['<svg></svg>'],
      pageSize: { w: 596, h: 842 },
      fields: [{ id: 'title.main', page: 1, x: 10, y: 20, w: 100, h: 14, rich: 'inline' }],
    };
    const { service, renderer, officialReports } = makeDeps(async () => compileOutput);

    const res = await service.render(SCOPE, 'monthly', {
      period: '2026-11',
      edits: { overrides: { 'title.main': plain('عنوان معدل') }, hidden: [] },
    });

    expect(renderer.compile).toHaveBeenCalledWith(
      expect.objectContaining({
        key: '7:official-report:monthly:2026-11:render',
        template: 'official-report.typ',
        pdf: false,
      }),
    );
    expect(res.pages).toEqual(['<svg></svg>']);
    expect(res.defaults['title.main']).toEqual(plain('تقرير نشاطات لشهر "نوفمبر 2026"'));
    expect(res.defaults['cover.establishment']).toEqual(plain('ثانوية باستور'));
    expect(officialReports.tally).toHaveBeenCalledWith(SCOPE, 'monthly', '2026-11');
    expect(res.defaults['tally.council.count']).toEqual(plain('4'));
    expect(res.defaults['tally.council.hours']).toEqual(plain('4.0'));
  });

  it('maps SupersededError to AppError(CONFLICT)', async () => {
    const { service } = makeDeps(async () => {
      throw new SupersededError();
    });

    await expect(
      service.render(SCOPE, 'monthly', { edits: { overrides: {}, hidden: [] } }),
    ).rejects.toMatchObject({ code: ErrorCode.CONFLICT });
  });

  it('compiles PDF under its own adviser, kind and period key', async () => {
    const pdfBytes = Buffer.from('%PDF-1.7\n');
    const { service, renderer } = makeDeps(async () => ({
      pages: ['<svg></svg>'],
      pageSize: { w: 596, h: 842 },
      fields: [],
      pdf: pdfBytes,
    }));

    const out = await service.pdf(SCOPE, 'monthly', { edits: { overrides: {}, hidden: [] } });
    expect(renderer.compile).toHaveBeenCalledWith(
      expect.objectContaining({ key: '7:official-report:monthly:2026-11:pdf', pdf: true }),
    );
    expect(out.bytes).toBe(pdfBytes);
    expect(out.filename).toBe('official-report-monthly-2026-11.pdf');
  });

  it("hands the compiler the adviser's logo, and none when there is none", async () => {
    const output: CompileOutput = { pages: ['<svg></svg>'], pageSize: { w: 596, h: 842 }, fields: [] };
    const { service, renderer, logos } = makeDeps(async () => output);
    const logo = { bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47]), format: 'png' as const };
    const forAdviser = vi.spyOn(logos, 'forAdviser').mockResolvedValueOnce(logo);

    await service.render(SCOPE, 'monthly', { edits: { overrides: {}, hidden: [] } });
    await service.render(SCOPE, 'monthly', { edits: { overrides: {}, hidden: [] } });

    expect(forAdviser).toHaveBeenCalledWith(SCOPE.adviserId);
    expect(vi.mocked(renderer.compile).mock.calls[0]?.[0]).toMatchObject({ logo });
    expect(vi.mocked(renderer.compile).mock.calls[1]?.[0]).not.toHaveProperty('logo');
  });
});
