import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ListPage, type ListPageColumn } from './index';

interface RowItem {
  id: number;
  name: string;
  status: string;
}

const SAMPLE_ITEMS: RowItem[] = [
  { id: 1, name: 'أحمد بن علي', status: 'نشط' },
  { id: 2, name: 'فاطمة الزهراء', status: 'مكتمل' },
];

const COLUMNS: ListPageColumn<RowItem>[] = [
  { key: 'name', label: 'الاسم', sortable: true, render: (r) => r.name },
  { key: 'status', label: 'الحالة', render: (r) => r.status },
];

describe('ListPage component suite', () => {
  it('renders Header with breadcrumbs, title, subtitle, and actions', () => {
    render(
      <ListPage>
        <ListPage.Header
          breadcrumbs={[{ label: 'الرئيسية', href: '/' }, { label: 'المقابلات' }]}
          title="المقابلات الإرشادية"
          subtitle="إدارة المقابلات"
          actions={<button type="button">جديد</button>}
        />
      </ListPage>,
    );

    expect(screen.getByText('الرئيسية')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'المقابلات الإرشادية' })).toBeInTheDocument();
    expect(screen.getByText('إدارة المقابلات')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'جديد' })).toBeInTheDocument();
  });

  it('renders Alert and calls onDismiss when closed', () => {
    const onDismiss = vi.fn();
    render(
      <ListPage.Alert
        message={{ type: 'ok', text: 'تم الحفظ بنجاح' }}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('تم الحفظ بنجاح');
    fireEvent.click(screen.getByRole('button', { name: 'إغلاق التنبيه' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders interactive KpiCards as buttons with aria-pressed', () => {
    const onSelect = vi.fn();
    render(
      <ListPage.KpiRow columns={2}>
        <ListPage.KpiCard label="الإجمالي" value={12} active onClick={onSelect} />
        <ListPage.KpiCard label="منجزة" value={5} tone="emerald" />
      </ListPage.KpiRow>,
    );

    const kpiBtn = screen.getByRole('button', { name: /الإجمالي/ });
    expect(kpiBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(kpiBtn);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('handles Toolbar search, clear, quick filter pills, sort, and view mode toggle', () => {
    const onSearchChange = vi.fn();
    const onQuickFilterChange = vi.fn();
    const onSortChange = vi.fn();
    const onViewModeChange = vi.fn();

    render(
      <ListPage.Toolbar
        search="أحمد"
        onSearchChange={onSearchChange}
        searchPlaceholder="بحث بالاسم"
        quickFilters={[
          { id: 'ALL', label: 'الكل' },
          { id: 'ACTIVE', label: 'نشط' },
        ]}
        activeQuickFilter="ALL"
        onQuickFilterChange={onQuickFilterChange}
        sortOptions={[
          { value: 'newest', label: 'الأحدث' },
          { value: 'oldest', label: 'الأقدم' },
        ]}
        sortValue="newest"
        onSortChange={onSortChange}
        viewMode="list"
        onViewModeChange={onViewModeChange}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('بحث بالاسم'), { target: { value: 'سارة' } });
    expect(onSearchChange).toHaveBeenCalledWith('سارة');

    fireEvent.click(screen.getByRole('button', { name: 'مسح البحث' }));
    expect(onSearchChange).toHaveBeenCalledWith('');

    fireEvent.click(screen.getByRole('button', { name: 'نشط' }));
    expect(onQuickFilterChange).toHaveBeenCalledWith('ACTIVE');

    fireEvent.change(screen.getByLabelText('ترتيب النتائج'), { target: { value: 'oldest' } });
    expect(onSortChange).toHaveBeenCalledWith('oldest');

    fireEvent.click(screen.getByRole('button', { name: 'عرض البطاقات' }));
    expect(onViewModeChange).toHaveBeenCalledWith('kanban');
  });

  it('renders Table rows, loading, empty, error, and sorting', () => {
    const onSort = vi.fn();
    const { rerender } = render(
      <ListPage.Table
        columns={COLUMNS}
        items={SAMPLE_ITEMS}
        getRowKey={(r) => r.id}
        sortBy="name"
        sortOrder="asc"
        onSort={onSort}
      />,
    );

    expect(screen.getByText('أحمد بن علي')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'الاسم' }));
    expect(onSort).toHaveBeenCalledWith('name', 'desc');

    rerender(
      <ListPage.Table
        columns={COLUMNS}
        items={[]}
        getRowKey={(r) => r.id}
        loading
        loadingMessage="جاري التحميل…"
      />,
    );
    expect(screen.getByText('جاري التحميل…')).toBeInTheDocument();

    rerender(
      <ListPage.Table
        columns={COLUMNS}
        items={[]}
        getRowKey={(r) => r.id}
        error="تعذر جلب البيانات"
      />,
    );
    expect(screen.getByText('تعذر جلب البيانات')).toBeInTheDocument();
  });

  it('renders Kanban cards and Pagination controls', () => {
    const onPageChange = vi.fn();
    render(
      <ListPage.Card>
        <ListPage.Kanban
          items={SAMPLE_ITEMS}
          getItemKey={(r) => r.id}
          renderCard={(r) => <div>{r.name}</div>}
        />
        <ListPage.Pagination page={2} limit={10} total={35} onPageChange={onPageChange} />
      </ListPage.Card>,
    );

    expect(screen.getByText('فاطمة الزهراء')).toBeInTheDocument();
    expect(screen.getAllByText('صفحة 2 من 4').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'صفحة 3' }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: 'الصفحة السابقة' }));
    expect(onPageChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('renders groupByToggle in Toolbar and grouped rows in Table', () => {
    const onToggle = vi.fn();
    render(
      <ListPage.Card>
        <ListPage.Toolbar
          groupByToggle={{ label: 'تجميع حسب الفئة', active: true, onToggle }}
        />
        <ListPage.Table
          columns={COLUMNS}
          items={SAMPLE_ITEMS}
          groups={[
            { key: 'g1', badge: 'TCE', label: 'التقويم وفحص المكتسبات', items: SAMPLE_ITEMS },
          ]}
          getRowKey={(r) => r.id}
        />
      </ListPage.Card>,
    );

    const groupBtn = screen.getByRole('button', { name: 'تجميع حسب الفئة' });
    expect(groupBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(groupBtn);
    expect(onToggle).toHaveBeenCalledTimes(1);

    expect(screen.getByText('TCE')).toBeInTheDocument();
    expect(screen.getByText('التقويم وفحص المكتسبات')).toBeInTheDocument();
    expect(screen.getByText('(2)')).toBeInTheDocument();
  });
});
