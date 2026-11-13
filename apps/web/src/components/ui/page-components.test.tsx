import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './empty-state';
import { PageHeader } from './page-header';
import { Pagination } from './pagination';
import { StatusBadge } from './status-badge';
import { DataTable } from './data-table';

describe('page components', () => {
  it('PageHeader renders a single h1 with an optional action', () => {
    render(<PageHeader title="التلاميذ" actions={<a href="/new">جديد</a>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'التلاميذ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'جديد' })).toBeInTheDocument();
  });

  it('EmptyState invites the next action instead of just stating emptiness', () => {
    render(
      <EmptyState
        title="لا توجد مقابلات اليوم"
        description="ابدأ بجدولة مقابلة"
        action={{ label: 'جدولة مقابلة', href: '/casework/interviews' }}
      />,
    );
    expect(screen.getByText('لا توجد مقابلات اليوم')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'جدولة مقابلة' })).toHaveAttribute(
      'href',
      '/casework/interviews',
    );
  });

  it('StatusBadge exposes its status through text and colour', () => {
    render(<StatusBadge status="danger">متأخر</StatusBadge>);
    const badge = screen.getByText('متأخر');
    expect(badge.className).toMatch(/bg-destructive/);
  });

  it('DataTable renders scoped headers and rows', () => {
    render(
      <DataTable
        columns={[
          { key: 'name', header: 'الاسم', render: (r: { id: number; name: string }) => r.name },
          {
            key: 'count',
            header: 'العدد',
            render: (r) => <span className="tabular-nums">{r.id}</span>,
          },
        ]}
        rows={[{ id: 1, name: 'أمين' }]}
        rowKey={(r) => r.id}
      />,
    );
    expect(screen.getByRole('columnheader', { name: 'الاسم' })).toHaveAttribute('scope', 'col');
    expect(screen.getByRole('cell', { name: 'أمين' })).toBeInTheDocument();
  });

  it('Pagination disables at the bounds and reports the current page', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageCount={3} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'السابق' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'التالي' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
    expect(screen.getByText('صفحة 1 من 3')).toBeInTheDocument();
  });
});
