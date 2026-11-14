import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Award, Calendar } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

describe('OdooSheet Component', () => {
  it('renders statusbar chevrons and triggers onStageChange when clicked', async () => {
    const { OdooSheet } = await import('./OdooSheet');
    const onStageChange = vi.fn();
    const user = userEvent.setup();

    render(
      <OdooSheet
        stages={[
          { id: 'scheduled', label: 'مجدولة' },
          { id: 'in_progress', label: 'قيد الإجراء' },
          { id: 'done', label: 'مكتملة' },
        ]}
        activeStageId="scheduled"
        onStageChange={onStageChange}
      >
        <div>محتوى الاستمارة</div>
      </OdooSheet>,
    );

    const inProgressBtn = screen.getByRole('button', { name: 'قيد الإجراء' });
    expect(inProgressBtn).toBeInTheDocument();
    await user.click(inProgressBtn);
    expect(onStageChange).toHaveBeenCalledWith('in_progress');
  });

  it('renders smart stat buttons and handles tab switching', async () => {
    const { OdooSheet } = await import('./OdooSheet');
    const onSmartClick = vi.fn();
    const user = userEvent.setup();

    render(
      <OdooSheet
        smartButtons={[
          {
            id: 'interviews',
            icon: Calendar,
            value: 5,
            label: 'مقابلات',
            onClick: onSmartClick,
          },
          {
            id: 'cards',
            icon: Award,
            value: 'بطاقة التوجيه',
            label: 'التقرير',
            href: '/cards/1',
          },
        ]}
        tabs={[
          { id: 'general', label: 'المعلومات العامة', content: <div>معلومات عامة</div> },
          { id: 'academic', label: 'المسار الدراسي', content: <div>مسار دراسي</div> },
        ]}
        defaultTab="general"
      >
        <div>محتوى أساسي</div>
      </OdooSheet>,
    );

    // Smart button
    const smartBtn = screen.getByRole('button', { name: /5 مقابلات/ });
    await user.click(smartBtn);
    expect(onSmartClick).toHaveBeenCalled();

    // Tabs
    expect(screen.getByText('معلومات عامة')).toBeInTheDocument();
    expect(screen.queryByText('مسار دراسي')).not.toBeInTheDocument();

    const academicTab = screen.getByRole('tab', { name: 'المسار الدراسي' });
    await user.click(academicTab);
    expect(screen.getByText('مسار دراسي')).toBeInTheDocument();
  });

  it('renders corner ribbon when ribbon prop is provided', async () => {
    const { OdooSheet } = await import('./OdooSheet');
    render(
      <OdooSheet ribbon={{ text: 'مشطوب', variant: 'danger' }}>
        <div>محتوى أساسي</div>
      </OdooSheet>,
    );

    const ribbon = screen.getByText('مشطوب');
    expect(ribbon).toBeInTheDocument();
    expect(ribbon.closest('[data-ribbon]')).toHaveClass('bg-red-500');
  });
});
