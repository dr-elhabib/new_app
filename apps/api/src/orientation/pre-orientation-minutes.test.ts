import { buildPreOrientationMinutes, calculatePreOrientation, type PreOrientationInput } from '@oriachad/shared';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { expectNotPrinted, expectPrinted, renderPdfText } from '../../test/support/typst-pdf-text';
import { TypstRenderer } from '../typst/typst-renderer';

const ST = 1;
const L = 2;
const VOC = 3;

/** Three 4AM students: one placed, one placed outside her wishes by the adviser, one proposed to vocational training. */
function inputs(): PreOrientationInput {
  const student = (id: number, nameAr: string, math: number, avg: number, wishes: number[], repeatCount = 0) => ({
    id,
    nameAr,
    classId: 10,
    classCode: '4AM1',
    levelCode: '4AM',
    sourceStreamCode: null,
    birthDate: '2011-04-01',
    repeatCount,
    marks: { T1: { MATH: math } },
    storedAverages: { T1: { value: avg, source: 'IMPORTED' as const } },
    wishes: wishes.map((optionId, i) => ({ rank: i + 1, optionId })),
  });
  return {
    station: 'T1',
    schoolYearStartYear: 2026,
    subjectNamesAr: { MATH: 'الرياضيات' },
    curriculum: { '4AM|': [{ code: 'MATH', coefficient: 1 }] },
    options: [
      { id: ST, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك علوم وتكنولوجيا', orderIndex: 1 },
      { id: L, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك آداب', orderIndex: 2 },
      { id: VOC, levelCode: '4AM', sourceStreamCode: null, type: 'VOCATIONAL_TRAINING', nameAr: 'التكوين المهني', orderIndex: 3 },
    ],
    profiles: [
      { optionId: ST, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
      { optionId: L, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
    ],
    settings: {
      levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 20, maxRepeats: 1 } },
      targetStreams: {
        [String(ST)]: { classes: 1, maxPerClass: 30, reservedSeats: 0, threshold: 12 },
        [String(L)]: { classes: 1, maxPerClass: 30, reservedSeats: 0 },
      },
      enabledUnofferedOptionIds: [],
    },
    students: [
      student(1, 'أمين قاسمي', 15, 14, [ST, L]),
      student(2, 'سارة بوزيد', 11, 11, [L]),
      student(3, 'ياسين عمراني', 6, 7, [VOC, L], 1),
    ],
    overrides: [{ studentId: 2, phase: 'PLACEMENT', optionId: ST, reasonAr: 'قرار مجلس القسم' }],
    rules: [],
  };
}

describe('pre-orientation minutes template', () => {
  let renderer: TypstRenderer;

  beforeAll(() => {
    renderer = new TypstRenderer();
  });

  afterAll(async () => {
    await renderer.onModuleDestroy();
  });

  it('prints the streams, the out-of-wishes override, the changed threshold and vocational proposals', async () => {
    const inp = inputs();
    const minutes = buildPreOrientationMinutes({
      inputs: inp,
      result: calculatePreOrientation(inp),
      finalizedAt: '2026-12-04T10:00:00.000Z',
    });
    const text = await renderPdfText(renderer, 'pre-orientation-minutes.typ', {
      data: { header: { establishmentName: 'متوسطة الأمل', schoolYearLabel: '2026/2027' }, minutes },
      edits: {},
    });
    expectPrinted(text, 'محضر إجراء عملية التوجيه المسبق');
    expectPrinted(text, 'ف1 — الفصل الأول');
    expectPrinted(text, 'جذع مشترك علوم وتكنولوجيا');
    expectPrinted(text, 'أمين قاسمي');
    expectPrinted(text, 'خارج الرغبات');
    expectPrinted(text, 'قرار مجلس القسم');
    expectPrinted(text, 'عتبة معدّلة هذه السنة: 12 (عتبة الملمح 10)');
    expectPrinted(text, 'التكوين المهني');
    expectPrinted(text, 'ياسين عمراني');
    expectNotPrinted(text, 'عتبة معدّلة هذه السنة: 10');
  });
});
