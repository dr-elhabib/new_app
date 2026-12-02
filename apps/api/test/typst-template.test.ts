import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { NodeCompiler, type NodeTypstDocument } from '@myriaddreamin/typst-ts-node-compiler';
import {
  Level,
  SchoolType,
  TaskStatus,
  type FieldBox,
  type JournalReport,
  type OfficialReportView,
  type PrintHeader,
  type DocumentEdits,
  type RichText,
} from '@oriachad/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { applyOverrides, buildDefaults } from '../src/journal/report-template-input';

const API_DIR = path.resolve(__dirname, '..');
const TEMPLATES_DIR = path.join(API_DIR, 'src/typst/templates');
const FONTS_DIR = path.join(API_DIR, 'assets/fonts');
const ARTIFACTS_DIR = path.join(API_DIR, 'test-artifacts');

const fieldBoxSchema = z.object({
  id: z.string(),
  page: z.number(),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
  rich: z.enum(['inline', 'block']),
}) satisfies z.ZodType<FieldBox>;

const HEADER: PrintHeader = {
  wilaya: 'الجزائر وسط',
  establishmentName: 'ثانوية الأمير عبد القادر',
  schoolYearLabel: '2026/2027',
  documentTitle: 'التقرير الشهري لنشاطات مستشاري التوجيه',
};

function secondaryFixture(): OfficialReportView {
  return {
    kind: 'monthly',
    period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
    schoolType: SchoolType.SECONDARY,
    adviserName: 'أحمد بن علي',
    sector: {
      levels: [
        {
          levelCode: Level.AS1,
          levelNameAr: 'أولى ثانوي',
          groups: [
            {
              streamCode: 'ST',
              streamNameAr: 'ج م ع وتك',
              girls: 120,
              boys: 100,
              total: 220,
              repeatGirls: 5,
              repeatBoys: 7,
              repeatTotal: 12,
            },
          ],
        },
      ],
    },
    information: {
      students: [
        {
          programItemId: 42,
          titleAr: 'التوجيه نحو الشعب',
          plannedStart: '2026-11-10',
          plannedEnd: '2026-11-10',
          status: TaskStatus.DONE,
          progressPct: 100,
          classCount: 6,
          audienceAr: 'أولى ثانوي',
          feedback: 'تفاعل جيد',
        },
      ],
      sessions: [{ date: '2026-11-12', titleAr: 'جلسة إعلامية', audienceAr: 'ثانية ثانوي' }],
    },
    guidance: [
      {
        programItemId: 55,
        titleAr: 'مقابلات التوجيه',
        plannedStart: '2026-11-15',
        plannedEnd: '2026-11-16',
        status: TaskStatus.IN_PROGRESS,
        progressPct: 50,
        classCount: 2,
        audienceAr: 'ثالثة ثانوي',
        feedback: null,
      },
    ],
    care: {
      studentInterviews: [{ levelCode: Level.AS1, levelNameAr: 'أولى ثانوي', count: 14, topicsAr: ['التأقلم'] }],
      parentInterviews: 4,
      followUps: [{ levelCode: Level.AS2, levelNameAr: 'ثانية ثانوي', count: 3, topicsAr: ['الغيابات'] }],
      repeaters: { total: 12, girls: 5 },
    },
    evaluation: {
      councils: [{ date: '2026-11-20', titleAr: 'مجلس التعليم' }],
      otherActivities: [{ date: '2026-11-25', titleAr: 'لقاء تنسيقي' }],
    },
  };
}

const TALLY: JournalReport = {
  kind: 'monthly',
  period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
  rows: [{ activityType: 'INTERVIEW', count: 14, beneficiaries: 14, minutes: 420 }],
  entries: [],
};

const plain = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];
const EMPTY_EDITS: DocumentEdits = { overrides: {}, hidden: [] };

describe('official-report.typ', () => {
  let compiler: NodeCompiler;

  beforeAll(() => {
    compiler = NodeCompiler.create({ workspace: TEMPLATES_DIR, fontArgs: [{ fontPaths: [FONTS_DIR] }] });
  });

  function compileReport(view: OfficialReportView, edits: DocumentEdits): NodeTypstDocument {
    const defaults = buildDefaults(view, TALLY, HEADER, view.kind, '2026-11-30');
    const data = applyOverrides(defaults, edits);
    const result = compiler.compile({
      mainFilePath: path.join(TEMPLATES_DIR, 'official-report.typ'),
      inputs: { data: JSON.stringify(data) },
    });
    const err = result.takeError();
    expect(err?.shortDiagnostics ?? []).toEqual([]);
    const doc = result.result;
    if (!doc) throw new Error('Typst produced no document');
    return doc;
  }

  function queryFields(doc: NodeTypstDocument): FieldBox[] {
    const raw: unknown = compiler.query(doc, { selector: '<oria-field>', field: 'value' });
    return z.array(fieldBoxSchema).parse(raw);
  }

  it('compiles secondary monthly fixture with >= 2 pages and expected fields', () => {
    const doc = compileReport(secondaryFixture(), EMPTY_EDITS);
    const svg = compiler.svg(doc);
    const pageCount = svg.match(/<g class="typst-page"/g)?.length ?? 0;
    expect(pageCount).toBeGreaterThanOrEqual(2);

    const fields = queryFields(doc);
    const ids = new Set(fields.map((f) => f.id));
    expect(ids.has('cover.center')).toBe(true);
    expect(ids.has('sector.1as.st.girls')).toBe(true);
    expect(ids.has('free.comment')).toBe(true);
    expect(ids.has('sign.place')).toBe(true);

    mkdirSync(ARTIFACTS_DIR, { recursive: true });
    const pdfPath = path.join(ARTIFACTS_DIR, 'official-report-fixture.pdf');
    writeFileSync(pdfPath, compiler.pdf(doc));
    try {
      execFileSync('pdftoppm', ['-png', '-r', '80', pdfPath, path.join(ARTIFACTS_DIR, 'official-report-fixture')]);
    } catch {
      // pdftoppm is optional in CI environments without poppler-utils
    }
  });

  it('removes cover.* boxes when cover is hidden', () => {
    const doc = compileReport(secondaryFixture(), { overrides: {}, hidden: ['cover'] });
    const fields = queryFields(doc);
    expect(fields.some((f) => f.id.startsWith('cover.'))).toBe(false);
    expect(fields.some((f) => f.id === 'title.main')).toBe(true);
  });

  it('renders typst syntax literally', () => {
    const literal = '#import "x": * ] $ \\ <l>';
    const doc = compileReport(secondaryFixture(), {
      overrides: { 'free.comment': plain(literal) },
      hidden: [],
    });
    const pdf = compiler.pdf(doc);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    let extracted = '';
    try {
      extracted = execFileSync('pdftotext', ['-', '-'], { input: pdf, encoding: 'utf8' });
    } catch {
      extracted = '';
    }
    if (extracted) {
      expect(extracted).toContain('import "x"');
    } else {
      const fields = queryFields(doc);
      expect(fields.some((f) => f.id === 'free.comment')).toBe(true);
    }
  });

  it('compiles middle-school fixture', () => {
    const middleView: OfficialReportView = {
      ...secondaryFixture(),
      kind: 'term',
      schoolType: SchoolType.MIDDLE,
      sector: {
        levels: [
          {
            levelCode: Level.AM1,
            levelNameAr: 'أولى متوسط',
            groups: [
              {
                streamCode: null,
                streamNameAr: null,
                girls: 90,
                boys: 85,
                total: 175,
                repeatGirls: 3,
                repeatBoys: 4,
                repeatTotal: 7,
              },
            ],
          },
        ],
      },
    };
    const doc = compileReport(middleView, EMPTY_EDITS);
    const fields = queryFields(doc);
    expect(fields.some((f) => f.id === 'sector.1am.all.total')).toBe(true);
  });
});
