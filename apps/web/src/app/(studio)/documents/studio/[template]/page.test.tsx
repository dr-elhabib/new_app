import {
  AccountStatus,
  PERIOD_TIMES,
  SchoolType,
  UserRole,
  type SessionInfo,
  type DocumentEdits,
  type GeneralStatisticsView,
  type RenderedDocumentView,
  type WeekView,
} from '@oriachad/shared';
import { render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { typstStudioService } from '@/services/typst-studio.service';
import GenericTypstStudioPage from './page';

let routeTemplate = 'program-week';
let routeSearch = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useParams: () => ({ template: routeTemplate }),
  useSearchParams: () => routeSearch,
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

vi.mock('@/services/typst-studio.service', () => ({
  typstStudioService: {
    fetchSource: vi.fn(),
    render: vi.fn(),
    pdf: vi.fn(),
  },
}));

interface StudioPropsSeen {
  documentKey: string;
  backHref: string;
  renderView: (edits: DocumentEdits) => Promise<RenderedDocumentView>;
}
const studioRenders: StudioPropsSeen[] = [];

/** Stands in for the studio: renders the document once, as the real one does on mount. */
vi.mock('@/components/document-studio/DocumentStudio', () => ({
  DocumentStudio: ({ documentKey, backHref, renderView }: StudioPropsSeen) => {
    studioRenders.push({ documentKey, backHref, renderView });
    useEffect(() => {
      void renderView({ overrides: {}, hidden: [] });
    }, [renderView]);
    return null;
  },
}));

const WEEK: WeekView = {
  week: 3,
  dates: ['2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08'],
  holidayDays: [false, false, false, false, false],
  slots: [],
};

const GENERAL_STATS: GeneralStatisticsView = {
  classesCount: 18,
  activeStudentsCount: 540,
  maleStudentsCount: 250,
  femaleStudentsCount: 290,
  transferredStudentsCount: 4,
  removedStudentsCount: 2,
  professorsCount: 38,
  coordinatorsCount: 9,
  interviewsCount: 24,
  openFollowUpsCount: 6,
  closedFollowUpsCount: 5,
};

const VIEW: RenderedDocumentView = { pages: [], pageSize: { w: 595, h: 842 }, fields: [], defaults: {} };

describe('generic Typst studio page', () => {
  beforeEach(() => {
    vi.mocked(typstStudioService.fetchSource).mockReset().mockResolvedValue(WEEK);
    vi.mocked(typstStudioService.render).mockReset().mockResolvedValue(VIEW);
  });

  it('posts the shared period times with the week program', async () => {
    routeTemplate = 'program-week';
    routeSearch = new URLSearchParams({ source: '/program/week/3', title: 'البرنامج الأسبوعي' });

    render(<GenericTypstStudioPage />);

    await waitFor(() => expect(typstStudioService.render).toHaveBeenCalled());
    expect(typstStudioService.fetchSource).toHaveBeenCalledWith('/program/week/3');
    const [req] = vi.mocked(typstStudioService.render).mock.calls[0]!;
    expect(req.template).toBe('program-week');
    expect(req.data).toMatchObject({ ...WEEK, periodTimes: PERIOD_TIMES });
  });

  it('never hands the studio the previous document under the next document key', async () => {
    routeTemplate = 'program-week';
    routeSearch = new URLSearchParams({ source: '/program/week/3', title: 'الأسبوع 3' });
    const { rerender } = render(<GenericTypstStudioPage />);
    await waitFor(() => expect(typstStudioService.render).toHaveBeenCalled());

    let resolveWeek4: (week: WeekView) => void = () => {};
    vi.mocked(typstStudioService.fetchSource).mockImplementation(
      () => new Promise<WeekView>((resolve) => (resolveWeek4 = resolve)),
    );
    studioRenders.length = 0;
    vi.mocked(typstStudioService.render).mockClear();
    routeSearch = new URLSearchParams({ source: '/program/week/4', title: 'الأسبوع 4' });
    rerender(<GenericTypstStudioPage />);
    resolveWeek4({ ...WEEK, week: 4 });

    await waitFor(() => expect(studioRenders.some((r) => r.documentKey.includes('/program/week/4'))).toBe(true));
    for (const seen of studioRenders) await seen.renderView({ overrides: {}, hidden: [] });
    for (const [req] of vi.mocked(typstStudioService.render).mock.calls) {
      expect(req.data).toMatchObject({ week: 4 });
    }
  });

  it('goes back only to an internal path', async () => {
    routeTemplate = 'cards-index';
    routeSearch = new URLSearchParams({ source: '/cards', title: 'فهرس', back: 'https://evil.example' });
    studioRenders.length = 0;
    render(<GenericTypstStudioPage />);
    await waitFor(() => expect(studioRenders.length).toBeGreaterThan(0));
    expect(studioRenders.every((r) => r.backHref === '/documents')).toBe(true);

    routeSearch = new URLSearchParams({ source: '/cards', title: 'فهرس', back: '/casework/cards' });
    studioRenders.length = 0;
    render(<GenericTypstStudioPage />);
    await waitFor(() => expect(studioRenders.some((r) => r.backHref === '/casework/cards')).toBe(true));
  });

  it('refuses a data source outside the allowlist without fetching it', () => {
    routeTemplate = 'cards-index';
    routeSearch = new URLSearchParams({ source: '/admin/users', title: 'فهرس' });
    render(<GenericTypstStudioPage />);

    expect(screen.getByText('مصدر بيانات غير مسموح.')).toBeInTheDocument();
    expect(typstStudioService.fetchSource).not.toHaveBeenCalled();
  });

  it('adds no period times to other templates', async () => {
    routeTemplate = 'stats-general';
    routeSearch = new URLSearchParams({ source: '/statistics/general', title: 'الإحصائيات العامة للمؤسسة' });
    vi.mocked(typstStudioService.fetchSource).mockResolvedValue(GENERAL_STATS);

    render(<GenericTypstStudioPage />);

    await waitFor(() => expect(typstStudioService.render).toHaveBeenCalled());
    const [req] = vi.mocked(typstStudioService.render).mock.calls[0]!;
    expect(req.data).not.toHaveProperty('periodTimes');
  });
});
