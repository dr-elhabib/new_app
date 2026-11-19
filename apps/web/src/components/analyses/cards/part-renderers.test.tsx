import { render, screen } from '@testing-library/react';
import type { AggregatedGradesData, CardPart, PastSchoolingPartData } from '@oriachad/shared';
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
});
