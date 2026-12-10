import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AggregatedGradesData, CardPart, PastSchoolingPartData, TermResultsPartData } from '@oriachad/shared';
import { describe, expect, it } from 'vitest';
import { renderParts } from './part-renderers';

describe('part-renderers', () => {
  it('renders aggregated GRADES part with subject rows and band columns', () => {
    const gradesData: AggregatedGradesData = {
      overallAverage: 14.5,
      totalStudents: 30,
      achieversCount: 25,
      subjects: [
        {
          subjectCode: 'MATH',
          nameAr: 'الرياضيات',
          subjectAverage: 13.8,
          bands: {
            '18_20': { count: 3, pct: 10 },
            '16_18': { count: 5, pct: 16.7 },
            '14_16': { count: 8, pct: 26.7 },
            '12_14': { count: 6, pct: 20 },
            '10_12': { count: 3, pct: 10 },
            lt_10: { count: 5, pct: 16.7 },
          },
        },
      ],
    };

    const parts: CardPart[] = [
      {
        key: 'GRADES',
        titleAr: 'النتائج المدرسية',
        order: 1,
        data: gradesData,
      },
    ];

    render(<>{renderParts(parts)}</>);

    expect(screen.getByText('الرياضيات')).toBeInTheDocument();
    expect(screen.getByText('13.8')).toBeInTheDocument();
    expect(screen.getByText('14.5')).toBeInTheDocument();
    // Band column headers should be present
    expect(screen.getByText(/18.*20/)).toBeInTheDocument();
    expect(screen.getByText(/أقل من 10|≤ 10|< 10/)).toBeInTheDocument();
  });

  it('skips unknown part key without throwing', () => {
    const parts: CardPart[] = [
      {
        key: 'UNKNOWN_FUTURE_PART',
        titleAr: 'تحليل مستقبلي',
        order: 99,
        data: { foo: 'bar' },
      },
    ];

    const { container } = render(<>{renderParts(parts)}</>);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders PAST_SCHOOLING part with diagnoses and whys', () => {
    const pastSchoolingData: PastSchoolingPartData = {
      diagnosisCount: 1,
      findings: [
        {
          diagnosisTitleAr: 'تراجع ملحوظ في مادة الرياضيات',
          whyAr: 'المعدل أقل من عتبة النجاح بعد أن كان جيدا في السنة السابقة',
        },
      ],
    };

    const parts: CardPart[] = [
      {
        key: 'PAST_SCHOOLING',
        titleAr: 'تحليل المسار السابق',
        order: 2,
        data: pastSchoolingData,
      },
    ];

    render(<>{renderParts(parts)}</>);

    expect(screen.getByText('تراجع ملحوظ في مادة الرياضيات')).toBeInTheDocument();
    expect(screen.getByText('المعدل أقل من عتبة النجاح بعد أن كان جيدا في السنة السابقة')).toBeInTheDocument();
  });

  it('renders the TERM_RESULTS part: switches between saved terms with average, pass rate, rank and progress', async () => {
    const user = userEvent.setup();
    const data: TermResultsPartData = {
      rows: [
        { term: 'T1', average: 11.5, passRate: 62.5, rank: 2, progress: null },
        { term: 'T2', average: 12.25, passRate: null, rank: null, progress: 0.75 },
      ],
    };
    render(<>{renderParts([{ key: 'TERM_RESULTS', titleAr: 'نتائج الفصول', order: 3, data }])}</>);
    expect(screen.getByRole('heading', { name: 'نتائج الفصول' })).toBeInTheDocument();
    expect(screen.getAllByText('+0.75').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'الفصل الأول' }));
    expect(screen.getAllByText('11.50').length).toBeGreaterThan(0);
  });

  it('a TERM_RESULTS part without rows says so instead of crashing', () => {
    render(<>{renderParts([{ key: 'TERM_RESULTS', titleAr: 'نتائج الفصول', order: 3, data: { rows: [] } }])}</>);
    expect(screen.getByText('لا توجد نتائج فصلية محفوظة.')).toBeInTheDocument();
  });

  it('renders EDUCATIONAL_ORGANIZATION student and level parts, and handles malformed data safely', () => {
    render(
      <>
        {renderParts([
          {
            key: 'EDUCATIONAL_ORGANIZATION',
            titleAr: 'التنظيم التربوي',
            order: 6,
            data: {
              kind: 'STUDENT',
              stations: [
                {
                  station: 'T1',
                  status: 'REPEAT',
                  statusAr: 'إعادة متوقعة',
                  statusOverridden: false,
                  average: 8.75,
                  whyAr: 'معدل ف1 = 8.75 < 10 → إعادة متوقعة',
                  diagnoses: [],
                },
              ],
            },
          },
        ])}
      </>,
    );
    expect(screen.getByText('إعادة متوقعة')).toBeInTheDocument();
    expect(screen.getByText('معدل ف1 = 8.75 < 10 → إعادة متوقعة')).toBeInTheDocument();

    render(
      <>
        {renderParts([
          {
            key: 'EDUCATIONAL_ORGANIZATION',
            titleAr: 'التنظيم التربوي',
            order: 6,
            data: { bad: true },
          },
        ])}
      </>,
    );
    expect(screen.getByText('لا توجد بيانات للتنظيم التربوي.')).toBeInTheDocument();
  });
});
