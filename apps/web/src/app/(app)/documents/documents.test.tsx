import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isAllowedStudioSource } from '@/lib/studio-url';
import { analysesService } from '@/services/analyses.service';
import DocumentsCenterPage from './page';

vi.mock('@/services/analyses.service', () => ({
  analysesService: {
    pastSchooling: vi.fn().mockResolvedValue({
      readiness: [],
      result: { findings: [], byDiagnosis: [], proposedGroups: [], noData: { studentIds: [] } },
    }),
  },
}));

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
      expect(links.length).toBe(22);
    });
  });

  it('links every studio document to an allowed source and back to the documents center', async () => {
    render(<DocumentsCenterPage />);
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'طباعة' })).toHaveLength(22));

    const studioLinks = screen
      .getAllByRole('link', { name: 'طباعة' })
      .map((a) => new URL(a.getAttribute('href') ?? '', 'http://app.test'))
      .filter((url) => url.pathname.startsWith('/documents/studio/'));
    expect(studioLinks.length).toBeGreaterThan(0);
    for (const url of studioLinks) {
      expect(isAllowedStudioSource(url.searchParams.get('source') ?? '')).toBe(true);
      expect(url.searchParams.get('back')).toBe('/documents');
    }
    const orphans = studioLinks.find((url) => url.searchParams.get('source') === '/statistics/students/orphans');
    expect(orphans?.searchParams.get('detailHeader')).toBe('صفة اليتم');
  });

  it('disables the past-schooling report card until past-schooling analysis is executed', async () => {
    vi.mocked(analysesService.pastSchooling).mockResolvedValueOnce({
      readiness: [],
      result: null,
    });
    render(<DocumentsCenterPage />);

    await waitFor(() => expect(screen.getAllByRole('link', { name: 'طباعة' })).toHaveLength(21));
    expect(screen.getByText('يتطلب تنفيذ تحليل الماضي الدراسي أولاً')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'طباعة' })).toBeDisabled();
  });
});
