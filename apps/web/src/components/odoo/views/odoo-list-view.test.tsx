import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OdooListView } from './OdooListView';

describe('OdooListView', () => {
  const sampleColumns = [
    { key: 'name', label: 'اسم العميل', sortable: true },
    { key: 'stage', label: 'المرحلة' },
    { key: 'total', label: 'المجموع', sortable: true },
  ];

  const sampleData = [
    { id: 'rec-1', name: 'شركة الأمل', stage: 'جديد', total: '15,000 د.ج' },
    { id: 'rec-2', name: 'مؤسسة النور', stage: 'مؤهل', total: '42,000 د.ج' },
  ];

  it('renders table headers and rows correctly', () => {
    render(<OdooListView columns={sampleColumns} data={sampleData} />);

    expect(screen.getByText('اسم العميل')).toBeInTheDocument();
    expect(screen.getByText('المرحلة')).toBeInTheDocument();
    expect(screen.getByText('المجموع')).toBeInTheDocument();

    expect(screen.getByText('شركة الأمل')).toBeInTheDocument();
    expect(screen.getByText('مؤسسة النور')).toBeInTheDocument();
  });

  it('renders empty message when data is empty', () => {
    render(
      <OdooListView
        columns={sampleColumns}
        data={[]}
        emptyMessage="لا توجد سجلات"
      />
    );
    expect(screen.getByText('لا توجد سجلات')).toBeInTheDocument();
  });

  it('clicking sortable column header calls onSort', () => {
    const onSort = vi.fn();
    render(
      <OdooListView
        columns={sampleColumns}
        data={sampleData}
        onSort={onSort}
      />
    );

    const sortableHeader = screen.getByRole('button', { name: /اسم العميل/i });
    fireEvent.click(sortableHeader);
    expect(onSort).toHaveBeenCalledWith('name', expect.stringMatching(/asc|desc/));
  });

  it('master select checkbox selects all rows', () => {
    const onSelectChange = vi.fn();
    render(
      <OdooListView
        columns={sampleColumns}
        data={sampleData}
        selectedIds={[]}
        onSelectChange={onSelectChange}
      />
    );

    const masterCheckbox = screen.getByRole('checkbox', { name: /تحديد الكل/i });
    fireEvent.click(masterCheckbox);
    expect(onSelectChange).toHaveBeenCalledWith(['rec-1', 'rec-2']);
  });

  it('row selection checkbox calls onSelectChange with toggled id', () => {
    const onSelectChange = vi.fn();
    render(
      <OdooListView
        columns={sampleColumns}
        data={sampleData}
        selectedIds={['rec-1']}
        onSelectChange={onSelectChange}
      />
    );

    const rowCheckbox = screen.getByRole('checkbox', { name: /تحديد rec-2/i });
    fireEvent.click(rowCheckbox);
    expect(onSelectChange).toHaveBeenCalledWith(['rec-1', 'rec-2']);
  });

  it('row click triggers onRowClick callback', () => {
    const onRowClick = vi.fn();
    render(
      <OdooListView
        columns={sampleColumns}
        data={sampleData}
        onRowClick={onRowClick}
      />
    );

    fireEvent.click(screen.getByText('شركة الأمل'));
    expect(onRowClick).toHaveBeenCalledWith(sampleData[0]);
  });
});
