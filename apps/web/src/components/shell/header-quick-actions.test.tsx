import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderQuickActions } from './HeaderQuickActions';

const mockTasks = [
  {
    id: 101,
    titleAr: 'تطبيق استبيان الميول والاهتمامات',
    plannedStart: '2026-11-15',
    plannedEnd: '2026-11-19',
    status: 'IN_PROGRESS',
    progress: { done: 1, total: 3 },
  },
  {
    id: 102,
    titleAr: 'مقابلات توجيه فردية',
    plannedStart: '2026-11-16',
    plannedEnd: '2026-11-20',
    status: 'TODO',
    progress: { done: 0, total: 2 },
  },
];

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
}));

import { apiFetch } from '@/lib/api';

describe('HeaderQuickActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiFetch).mockResolvedValue({
      today: '2026-11-18',
      tasksThisWeek: mockTasks,
      interviewsToday: [],
      overdueTasks: [],
      staleFollowUps: [],
      gradeProgress: null,
      setup: {
        profile: true,
        staff: true,
        students: true,
        classes: true,
        professors: true,
        yearProgram: true,
      },
    });
  });

  it('renders all 4 quick-action triggers', async () => {
    render(<HeaderQuickActions />);

    expect(screen.getByRole('link', { name: /البرنامج الأسبوعي/i })).toHaveAttribute(
      'href',
      '/program/week',
    );
    expect(screen.getByRole('button', { name: /للإنجاز هذا الأسبوع/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /السجلات/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /مخرجات النشاط/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  it('opens due this week popover and shows task list with links', async () => {
    const user = userEvent.setup();
    render(<HeaderQuickActions />);

    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    const tasksBtn = screen.getByRole('button', { name: /للإنجاز هذا الأسبوع/i });
    await user.click(tasksBtn);

    expect(screen.getByText('تطبيق استبيان الميول والاهتمامات')).toBeInTheDocument();
    expect(screen.getByText('مقابلات توجيه فردية')).toBeInTheDocument();

    const taskLink = screen.getByRole('menuitem', { name: /تطبيق استبيان الميول والاهتمامات/i });
    expect(taskLink).toHaveAttribute('href', '/program/tasks/101');

    const viewAllLink = screen.getByRole('menuitem', { name: /عرض جدول الأسبوع/i });
    expect(viewAllLink).toHaveAttribute('href', '/program/week');
  });

  it('opens registers dropdown with journal, interviews, and follow-ups', async () => {
    const user = userEvent.setup();
    render(<HeaderQuickActions />);

    const registersBtn = screen.getByRole('button', { name: /السجلات/i });
    await user.click(registersBtn);

    expect(
      screen.getByRole('menuitem', { name: /سجل النشاطات اليومية/i }),
    ).toHaveAttribute('href', '/planning/journal');
    expect(
      screen.getByRole('menuitem', { name: /سجل المقابلات/i }),
    ).toHaveAttribute('href', '/casework/interviews');
    expect(
      screen.getByRole('menuitem', { name: /سجل المتابعات/i }),
    ).toHaveAttribute('href', '/casework/follow-ups');
  });

  it('opens activity outputs / cards dropdown with all card links', async () => {
    const user = userEvent.setup();
    render(<HeaderQuickActions />);

    const cardsBtn = screen.getByRole('button', { name: /مخرجات النشاط/i });
    await user.click(cardsBtn);

    expect(
      screen.getByRole('menuitem', { name: /بطاقة التلميذ/i }),
    ).toHaveAttribute('href', '/analyses/cards/student');
    expect(
      screen.getByRole('menuitem', { name: /بطاقة القسم/i }),
    ).toHaveAttribute('href', '/analyses/cards/class');
    expect(
      screen.getByRole('menuitem', { name: /بطاقة المستوى/i }),
    ).toHaveAttribute('href', '/analyses/cards/level');
    expect(
      screen.getByRole('menuitem', { name: /بطاقة المادة/i }),
    ).toHaveAttribute('href', '/analyses/cards/subject');
    expect(
      screen.getByRole('menuitem', { name: /بطاقة الشعبة/i }),
    ).toHaveAttribute('href', '/analyses/cards/specialty');
    expect(
      screen.getByRole('menuitem', { name: /بطاقة المؤسسة/i }),
    ).toHaveAttribute('href', '/analyses/cards/establishment');
    expect(
      screen.getByRole('menuitem', { name: /كافة البطاقات التقنية/i }),
    ).toHaveAttribute('href', '/casework/cards');
  });
});
