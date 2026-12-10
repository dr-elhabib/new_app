import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/data/grades',
}));

vi.mock('@/services/help.service', () => ({
  helpService: {
    forScreen: vi.fn().mockResolvedValue({
      id: 1,
      screenKey: 'grades.board',
      slug: 'grades-board',
      titleAr: 'النقاط',
      bodyMd: 'دليل',
      category: 'البيانات',
      keywords: [],
      supportUrl: null,
    }),
  },
}));

const { HelpButton } = await import('./HelpButton');

describe('HelpButton', () => {
  it('opens the help article without embedding support chat', async () => {
    const user = userEvent.setup();
    render(<HelpButton />);
    await user.click(screen.getByRole('button', { name: 'مساعدة حول هذه الصفحة' }));
    expect(await screen.findByText('النقاط')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'اسأل الدعم' })).not.toBeInTheDocument();
  });
});
