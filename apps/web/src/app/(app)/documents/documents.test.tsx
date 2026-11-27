import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DocumentsCenterPage from './page';

vi.mock('@/services/technical-cards.service', () => ({
  technicalCardsService: {
    list: vi.fn().mockResolvedValue([{ id: 11, titleAr: 'بطاقة تجريبية' }]),
  },
}));

vi.mock('@/services/program.service', () => ({
  programService: {
    yearItems: vi.fn().mockResolvedValue([{ id: 22, titleAr: 'مهمة تجريبية' }]),
  },
}));

describe('DocumentsCenterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all three document sections and interactive card/task pickers', async () => {
    render(<DocumentsCenterPage />);

    expect(screen.getByText('الوثائق والإحصائيات')).toBeInTheDocument();
    expect(screen.getByText('البرامج والبطاقات التقنية')).toBeInTheDocument();
    expect(screen.getByText('التقارير والسجلات')).toBeInTheDocument();
    expect(screen.getByText('الإحصائيات')).toBeInTheDocument();

    expect(screen.getByText('البرنامج السنوي')).toBeInTheDocument();
    expect(screen.getByText('بطاقة تقنية محددة')).toBeInTheDocument();
    expect(screen.getByText('تقرير إنجاز مهمة')).toBeInTheDocument();
    expect(screen.getByText('تقرير المقابلات الإرشادية')).toBeInTheDocument();
    expect(screen.getByText('الإحصائيات العامة للمؤسسة')).toBeInTheDocument();

    await waitFor(() => {
      const links = screen.getAllByRole('link', { name: 'طباعة' });
      expect(links.length).toBe(20);
    });
  });
});
