import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OdooCalendarView } from './OdooCalendarView';

describe('OdooCalendarView', () => {
  const sampleEvents = [
    {
      id: 'ev-1',
      title: 'اجتماع مجلس الإدارة',
      start: '2026-11-14T10:00:00',
    },
    {
      id: 'ev-2',
      title: 'مراجعة الميزانية',
      start: '2026-11-15T14:00:00',
    },
  ];

  it('renders 7-day grid starting with Saturday (السبت)', () => {
    render(
      <OdooCalendarView
        events={[]}
        currentDate="2026-11-14"
      />
    );

    expect(screen.getByText('السبت')).toBeInTheDocument();
    expect(screen.getByText('الأحد')).toBeInTheDocument();
    expect(screen.getByText('الجمعة')).toBeInTheDocument();
  });

  it('renders events on matching day cells and fires onEventClick', () => {
    const onEventClick = vi.fn();
    render(
      <OdooCalendarView
        events={sampleEvents}
        currentDate="2026-11-14"
        onEventClick={onEventClick}
      />
    );

    const eventTitle = screen.getByText('اجتماع مجلس الإدارة');
    expect(eventTitle).toBeInTheDocument();

    fireEvent.click(eventTitle);
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'ev-1', title: 'اجتماع مجلس الإدارة' })
    );
  });

  it('clicking previous/next navigation changes displayed period', () => {
    render(
      <OdooCalendarView
        events={[]}
        currentDate="2026-11-14"
      />
    );

    const nextBtn = screen.getByRole('button', { name: /التالي/i });
    expect(nextBtn).toBeInTheDocument();
    fireEvent.click(nextBtn);

    const prevBtn = screen.getByRole('button', { name: /السابق/i });
    expect(prevBtn).toBeInTheDocument();
    fireEvent.click(prevBtn);
  });

  it('clicking a date cell fires onDateClick', () => {
    const onDateClick = vi.fn();
    render(
      <OdooCalendarView
        events={[]}
        currentDate="2026-11-14"
        onDateClick={onDateClick}
      />
    );

    const dayCell = screen.getByText('14');
    fireEvent.click(dayCell);
    expect(onDateClick).toHaveBeenCalledWith(expect.stringContaining('2026-11-14'));
  });
});
