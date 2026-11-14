import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OdooPivotTable } from './OdooPivotTable';

describe('OdooPivotTable', () => {
  const sampleData = [
    { region: 'الشمال', category: 'أجهزة', sales: 100 },
    { region: 'الشمال', category: 'خدمات', sales: 50 },
    { region: 'الجنوب', category: 'أجهزة', sales: 200 },
    { region: 'الجنوب', category: 'خدمات', sales: 80 },
  ];

  const sampleRows = [{ key: 'region', label: 'المنطقة' }];
  const sampleColumns = [{ key: 'category', label: 'الفئة' }];
  const sampleMeasures = [
    { key: 'sales', label: 'المبيعات', aggregate: 'sum' as const },
  ];

  it('renders cross-tabulated table headers and row dimensions', () => {
    render(
      <OdooPivotTable
        data={sampleData}
        rows={sampleRows}
        columns={sampleColumns}
        measures={sampleMeasures}
      />
    );

    // Row dimension header and values
    expect(screen.getByText('المنطقة')).toBeInTheDocument();
    expect(screen.getByText('الشمال')).toBeInTheDocument();
    expect(screen.getByText('الجنوب')).toBeInTheDocument();

    // Column values
    expect(screen.getByText('أجهزة')).toBeInTheDocument();
    expect(screen.getByText('خدمات')).toBeInTheDocument();
  });

  it('computes cell values, row totals, column totals, and grand total', () => {
    render(
      <OdooPivotTable
        data={sampleData}
        rows={sampleRows}
        columns={sampleColumns}
        measures={sampleMeasures}
      />
    );

    // North row: devices 100, services 50 => row total 150
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByText('150')).toBeInTheDocument();

    // South row: devices 200, services 80 => row total 280
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.getByText('280')).toBeInTheDocument();

    // Column totals: devices 300, services 130
    expect(screen.getByText('300')).toBeInTheDocument();
    expect(screen.getByText('130')).toBeInTheDocument();

    // Grand total: 430
    expect(screen.getByText('430')).toBeInTheDocument();
  });
});
