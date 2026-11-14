import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

describe('Chatter Component', () => {
  it('renders timeline activities, logs notes, and toggles collapse state', async () => {
    const { Chatter } = await import('./Chatter');
    const onLogNote = vi.fn();
    const onSchedule = vi.fn();
    const user = userEvent.setup();

    const activities = [
      {
        id: '1',
        author: 'المستشار أمين',
        date: '2024-11-14 10:30',
        content: 'مقابلة توجيه أولية حول الرغبات',
        type: 'interview' as const,
      },
    ];

    render(
      <Chatter
        activities={activities}
        onLogNote={onLogNote}
        onScheduleActivity={onSchedule}
      />,
    );

    expect(screen.getByText('مقابلة توجيه أولية حول الرغبات')).toBeInTheDocument();
    expect(screen.getByText('المستشار أمين')).toBeInTheDocument();

    const noteBtn = screen.getByRole('button', { name: 'تسجيل ملاحظة' });
    await user.click(noteBtn);
    expect(onLogNote).toHaveBeenCalled();

    const scheduleBtn = screen.getByRole('button', { name: 'جدولة نشاط' });
    await user.click(scheduleBtn);
    expect(onSchedule).toHaveBeenCalled();

    const collapseBtn = screen.getByRole('button', { name: 'إخفاء سجل الأنشطة' });
    await user.click(collapseBtn);
    expect(screen.getByRole('button', { name: 'إظهار سجل الأنشطة' })).toBeInTheDocument();
  });

  it('renders empty state when activities are empty', async () => {
    const { Chatter } = await import('./Chatter');
    render(<Chatter activities={[]} />);
    expect(screen.getByText('لا توجد أنشطة مسجلة بعد')).toBeInTheDocument();
  });

  it('opens ActivitySchedulerDialog when onAddScheduledActivity is provided', async () => {
    const { Chatter } = await import('./Chatter');
    const onAddScheduledActivity = vi.fn();
    const user = userEvent.setup();

    render(<Chatter onAddScheduledActivity={onAddScheduledActivity} />);

    const scheduleBtn = screen.getByRole('button', { name: 'جدولة نشاط' });
    await user.click(scheduleBtn);

    expect(screen.getByRole('heading', { name: 'جدولة نشاط جديد' })).toBeInTheDocument();
  });
});
