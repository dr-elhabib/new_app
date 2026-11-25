import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdviserCardPage from './page';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useParams: () => ({ id: '42' }),
  usePathname: () => '/cards/42',
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

const mockReferenceCard = {
  id: 42,
  code: 'TC_REF',
  titleAr: 'بطاقة التوجيه الرسمية',
  category: 'ORIENTATION',
  categoryId: 1,
  categoryLookup: { id: 1, nameAr: 'التوجيه', code: 'ORIENTATION' },
  origin: 'REFERENCE',
  isModified: false,
  timeType: 'TEMPORARY',
  materielToots: 'أقلام ومطبوعات',
  feedback: 'ملاحظات التقويم',
  image: null,
  plannedStart: '2024-10-01',
  plannedEnd: '2024-10-15',
  runMonth: 10,
  runWeek: 2,
  updateAvailable: false,
  changelog: [],
  steps: [
    {
      id: 1,
      position: 1,
      titleAr: 'عقد جلسة إعلامية',
      kind: 'MANUAL',
      target: null,
      dependsOnPositions: [],
      origin: 'REFERENCE',
    },
  ],
  audiences: [{ id: 1, nameAr: 'تلاميذ الأولى ثانوي' }],
  objectives: [
    {
      id: 1,
      contentAr: 'تحديد المسار الدراسي المناسب',
      subObjectives: [{ id: 1, objectiveId: 1, contentAr: 'استكشاف الميول الدراسية', archivedAt: null, createdAt: '', updatedAt: '' }],
    },
  ],
  humanTools: [{ id: 1, firstName: 'سعيد', lastName: 'عمر', address: 'ثانوية النجاح' }],
  diagnoses: [{ id: 1, titleAr: 'قلق الامتحانات', categoryAr: 'PSYCHOLOGICAL' }],
  officialTexts: [{ id: 1, number: '05/2023', titleAr: 'المنشور الوزاري للتوجيه', date: '2023-09-01', categoryId: 1 }],
};

const mockOwnCard = {
  ...mockReferenceCard,
  id: 99,
  titleAr: 'بطاقتي الخاصة للتوجيه',
  origin: 'OWN',
  timeType: 'PERMANENT',
  runMonth: 11,
  runWeek: 3,
  audiences: [{ id: 1, nameAr: 'تلاميذ الأولى ثانوي' }],
  objectives: [
    {
      id: 1,
      contentAr: 'تحديد المسار الدراسي المناسب',
      subObjectives: [{ id: 1, objectiveId: 1, contentAr: 'استكشاف الميول الدراسية', archivedAt: null, createdAt: '', updatedAt: '' }],
    },
  ],
  humanTools: [],
  diagnoses: [],
  officialTexts: [],
};

const mockCategories = [{ id: 1, nameAr: 'التوجيه', code: 'ORIENTATION' }];
const mockAudiences = [
  { id: 1, nameAr: 'تلاميذ الأولى ثانوي' },
  { id: 2, nameAr: 'أولياء التلاميذ' },
];
const mockObjectives = [
  {
    id: 1,
    contentAr: 'تحديد المسار الدراسي المناسب',
    subObjectives: [{ id: 1, objectiveId: 1, contentAr: 'استكشاف الميول الدراسية', archivedAt: null, createdAt: '', updatedAt: '' }],
  },
];
const mockHumanTools = [{ id: 1, firstName: 'سعيد', lastName: 'عمر', address: 'ثانوية النجاح' }];
const mockDiagnoses = [{ id: 1, titleAr: 'قلق الامتحانات', categoryAr: 'PSYCHOLOGICAL' }];
const mockOfficialTexts = [
  { id: 1, number: '05/2023', titleAr: 'المنشور الوزاري للتوجيه', date: '2023-09-01', categoryId: 1 },
];

describe('Adviser Technical Card Detail Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/cards/42') return mockReferenceCard;
      if (url === '/cards/99') return mockOwnCard;
      if (url === '/admin/tc-categories') return mockCategories;
      if (url === '/admin/audiences') return mockAudiences;
      if (url === '/admin/general-objectives') return mockObjectives;
      if (url === '/admin/human-tools') return mockHumanTools;
      if (url === '/diagnoses' || url === '/admin/diagnoses') return mockDiagnoses;
      if (url === '/admin/official-texts') return mockOfficialTexts;
      if (url.startsWith('/cards/') && url.includes('PUT')) return { ...mockOwnCard };
      return {};
    });
  });

  it('renders REFERENCE card with tabs, timeType badge, and read-only lookups', async () => {
    render(<AdviserCardPage />);

    expect(await screen.findByDisplayValue('بطاقة التوجيه الرسمية')).toBeInTheDocument();
    expect(screen.getAllByText(/مؤقت/)[0]).toBeInTheDocument();

    // Tabs exist
    expect(screen.getByText('خطوات التنفيذ والمواعيد')).toBeInTheDocument();
    expect(screen.getByText('المعطيات والأهداف')).toBeInTheDocument();
    expect(screen.getByText('الوسائل والملاحظات')).toBeInTheDocument();

    // Switch to Lookups Tab
    const user = userEvent.setup();
    const lookupsTab = screen.getByText('المعطيات والأهداف');
    await user.click(lookupsTab);

    // Read-only lookups are displayed
    expect(await screen.findByText('تلاميذ الأولى ثانوي')).toBeInTheDocument();
    expect(screen.getByText('تحديد المسار الدراسي المناسب')).toBeInTheDocument();
    expect(screen.getByText('استكشاف الميول الدراسية')).toBeInTheDocument();
  });

  it('allows editing lookups, materials, and timeType on OWN card and submits update', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/cards/42') return mockOwnCard;
      if (url === '/admin/tc-categories') return mockCategories;
      if (url === '/admin/audiences') return mockAudiences;
      if (url === '/admin/general-objectives') return mockObjectives;
      if (url === '/admin/human-tools') return mockHumanTools;
      if (url === '/diagnoses' || url === '/admin/diagnoses') return mockDiagnoses;
      if (url === '/admin/official-texts') return mockOfficialTexts;
      return {};
    });

    render(<AdviserCardPage />);

    await screen.findByDisplayValue('بطاقتي الخاصة للتوجيه');

    // Switch to Lookups Tab
    const lookupsTab = screen.getByText('المعطيات والأهداف');
    await user.click(lookupsTab);

    // Verify sub-objectives rendered under checked general objective
    expect(await screen.findByText('استكشاف الميول الدراسية')).toBeInTheDocument();

    // Toggle the second audience
    const parentsCheckbox = await screen.findByLabelText('أولياء التلاميذ');
    await user.click(parentsCheckbox);

    // Switch to Materials Tab
    const materialsTab = screen.getByText('الوسائل والملاحظات');
    await user.click(materialsTab);

    const materialsInput = screen.getByLabelText(/الوسائل المادية/);
    await user.type(materialsInput, 'طابعة وأوراق ملونة');

    // Save
    const saveBtn = screen.getAllByRole('button', { name: 'حفظ التعديلات' })[0]!;
    await user.click(saveBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/cards/42',
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"audienceIds":[1,2]'),
        }),
      );
    });

    const putCall = mockApiFetch.mock.calls.find(
      (c) => c[0] === '/cards/42' && c[1]?.method === 'PUT',
    );
    expect(putCall).toBeDefined();
    const sentBody = JSON.parse(putCall![1].body);
    expect(sentBody.runMonth).toBe(11);
    expect(sentBody.runWeek).toBe(3);
  });

  it('renders structured CardStepTargetPicker for adviser step editing and saves formatted target', async () => {
    const user = userEvent.setup();
    render(<AdviserCardPage />);

    expect(await screen.findByDisplayValue('عقد جلسة إعلامية')).toBeInTheDocument();

    const kindSelect = screen.getByLabelText('نوع الخطوة');
    await user.selectOptions(kindSelect, 'OPEN_ANALYSIS');

    const analysisSelect = screen.getByLabelText('التحليل المطلوب');
    await user.selectOptions(analysisSelect, 'TERM_ANALYSIS');

    const termSelect = screen.getByLabelText('الفصل الدراسي');
    await user.selectOptions(termSelect, 'T2');

    const saveBtn = screen.getAllByRole('button', { name: 'حفظ التعديلات' })[0]!;
    await user.click(saveBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/cards/42',
        expect.objectContaining({
          method: 'PUT',
        }),
      );
    });

    const putCall = mockApiFetch.mock.calls.find(
      (c) => c[0] === '/cards/42' && c[1]?.method === 'PUT',
    );
    const sentBody = JSON.parse(putCall![1].body);
    expect(sentBody.steps[0].kind).toBe('OPEN_ANALYSIS');
    expect(sentBody.steps[0].target).toBe('TERM_ANALYSIS?term=T2');
  });
});
