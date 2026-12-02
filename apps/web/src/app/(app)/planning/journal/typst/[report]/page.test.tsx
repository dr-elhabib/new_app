import {
  AccountStatus,
  SchoolType,
  UserRole,
  type RenderedDocumentView,
  type SessionInfo,
} from '@oriachad/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { typstReportService } from '@/services/typst-report.service';
import TypstReportPage from './page';

vi.mock('next/navigation', () => ({
  useParams: () => ({ report: 'monthly' }),
  useSearchParams: () => new URLSearchParams('period=2026-11'),
}));

const SESSION: SessionInfo = {
  user: {
    id: 7,
    fullName: 'أمين المستشار',
    email: 'adviser@example.test',
    phone: '0550000000',
    role: UserRole.ADVISER,
    status: AccountStatus.ACTIVE,
    schoolType: SchoolType.MIDDLE,
    establishmentId: 3,
  },
  currentYearId: 1,
  subscription: null,
};

vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: SESSION, reload: vi.fn() }),
}));

vi.mock('@/services/typst-report.service', () => ({
  typstReportService: {
    render: vi.fn(),
    pdf: vi.fn(),
  },
}));

describe('TypstReportPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading then PageCanvas with mocked service', async () => {
    const view: RenderedDocumentView = {
      pages: ['<svg></svg>'],
      pageSize: { w: 596, h: 842 },
      fields: [{ id: 'title.main', page: 1, x: 20, y: 20, w: 100, h: 14, rich: 'inline' }],
      defaults: { 'title.main': [{ kind: 'p', runs: [{ text: 'تقرير نشاطات' }] }] },
    };
    vi.mocked(typstReportService.render).mockResolvedValueOnce(view);

    render(<TypstReportPage />);
    expect(screen.getByText('جارٍ تحديث الصفحات…')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('img', { name: 'الصفحة 1' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'تقرير نشاطات' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    expect(screen.getByRole('button', { name: 'تقرير نشاطات' })).toBeInTheDocument();
  });

  it('includes the tally appendix section and lets the user hide it', async () => {
    const view: RenderedDocumentView = {
      pages: ['<svg></svg>'],
      pageSize: { w: 596, h: 842 },
      fields: [],
      defaults: {},
    };
    vi.mocked(typstReportService.render).mockResolvedValue(view);

    render(<TypstReportPage />);
    await waitFor(() => expect(screen.getByRole('img', { name: 'الصفحة 1' })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    const tallyCheckbox = screen.getByLabelText('حصيلة النشاطات حسب النوع');
    expect(tallyCheckbox).toBeChecked();

    fireEvent.click(tallyCheckbox);
    await waitFor(() => {
      const lastCall = vi.mocked(typstReportService.render).mock.calls.at(-1);
      expect(lastCall?.[1].edits.hidden).toContain('tally');
    });
  });
});
