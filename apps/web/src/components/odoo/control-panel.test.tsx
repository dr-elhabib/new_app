import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

describe('ControlPanel & ViewSwitcher', () => {
  it('renders breadcrumbs, search input, actions, and responds to view switcher toggle', async () => {
    const { ControlPanel } = await import('./ControlPanel');
    const onViewChange = vi.fn();
    const onSearchChange = vi.fn();
    const onFilterRemove = vi.fn();

    const user = userEvent.setup();
    render(
      <ControlPanel
        breadcrumbs={[
          { label: 'التلاميذ', href: '/students' },
          { label: '4 متوسط 1' },
        ]}
        searchQuery="أمين"
        onSearchChange={onSearchChange}
        activeFilters={[{ id: 'repeaters', label: 'معيدون' }]}
        onFilterRemove={onFilterRemove}
        currentView="list"
        onViewChange={onViewChange}
        primaryAction={{ label: 'تلميذ جديد', onClick: vi.fn() }}
      />,
    );

    // Breadcrumbs
    expect(screen.getByRole('link', { name: 'التلاميذ' })).toHaveAttribute('href', '/students');
    expect(screen.getByText('4 متوسط 1')).toBeInTheDocument();

    // Primary action
    expect(screen.getByRole('button', { name: 'تلميذ جديد' })).toBeInTheDocument();

    // Filter chip removal
    const chipRemoveBtn = screen.getByRole('button', { name: 'إزالة معيدون' });
    await user.click(chipRemoveBtn);
    expect(onFilterRemove).toHaveBeenCalledWith('repeaters');

    // View switcher
    const kanbanBtn = screen.getByRole('button', { name: 'عرض البطاقات' });
    await user.click(kanbanBtn);
    expect(onViewChange).toHaveBeenCalledWith('kanban');
  });
});
