import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CardEditorPage from './page';

const mockPush = vi.fn();
let mockParamsId = '10';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useParams: () => ({ id: mockParamsId }),
  usePathname: () => `/admin/cards/${mockParamsId}`,
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

const mockCard = {
  id: 10,
  code: 'TC_001',
  titleAr: 'بطاقة التوجيه المدرسي',
  category: 'ORIENTATION',
  categoryId: 1,
  categoryLookup: { id: 1, nameAr: 'التوجيه', code: 'ORIENTATION' },
  audience: 'SECONDARY',
  timeType: 'TEMPORARY',
  materielToots: 'أقلام، مطبوعات',
  feedback: 'ملاحظات وتوجيهات خاصة',
  image: 'https://example.com/card.png',
  runMonth: 10,
  runWeek: 2,
  version: 1,
  publishedVersion: null,
  changelog: [],
  archivedAt: null,
  steps: [
    {
      id: 1,
      position: 1,
      titleAr: 'الخطوة الأولى',
      kind: 'MANUAL',
      target: null,
      dependsOnPositions: [],
    },
  ],
  audiences: [{ id: 1, nameAr: 'تلاميذ السنة أولى ثانوي' }],
  objectives: [
    {
      id: 1,
      contentAr: 'إعلام التلاميذ بالشعب',
      subObjectives: [{ id: 1, objectiveId: 1, contentAr: 'التعرف على مسالك التوجيه', archivedAt: null, createdAt: '', updatedAt: '' }],
    },
  ],
  humanTools: [{ id: 1, firstName: 'أحمد', lastName: 'علي', address: 'الجزائر' }],
  diagnoses: [{ id: 1, titleAr: 'صعوبة في الاختيار الدراسي', categoryAr: 'ACADEMIC' }],
  officialTexts: [{ id: 1, number: '12/2024', titleAr: 'منشور وزاري', date: '2024-01-15', categoryId: 1 }],
};

const mockCategories = [
  { id: 1, nameAr: 'التوجيه', code: 'ORIENTATION' },
  { id: 2, nameAr: 'التقييم', code: 'TCE' },
];
const mockAudiences = [
  { id: 1, nameAr: 'تلاميذ السنة أولى ثانوي' },
  { id: 2, nameAr: 'الأولياء' },
];
const mockObjectives = [
  {
    id: 1,
    contentAr: 'إعلام التلاميذ بالشعب',
    subObjectives: [{ id: 1, objectiveId: 1, contentAr: 'التعرف على مسالك التوجيه', archivedAt: null, createdAt: '', updatedAt: '' }],
  },
];
const mockHumanTools = [{ id: 1, firstName: 'أحمد', lastName: 'علي', address: 'الجزائر' }];
const mockDiagnoses = [{ id: 1, titleAr: 'صعوبة في الاختيار الدراسي', categoryAr: 'ACADEMIC' }];
const mockOfficialTexts = [
  { id: 1, number: '12/2024', titleAr: 'منشور وزاري', date: '2024-01-15', categoryId: 1 },
];

describe('Admin Reference Card Edit Page', () => {
  beforeEach(() => {
    mockParamsId = '10';
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/admin/cards/10') return mockCard;
      if (url === '/admin/tc-categories') return mockCategories;
      if (url === '/admin/audiences') return mockAudiences;
      if (url === '/admin/general-objectives') return mockObjectives;
      if (url === '/admin/human-tools') return mockHumanTools;
      if (url === '/admin/diagnoses') return mockDiagnoses;
      if (url === '/admin/official-texts') return mockOfficialTexts;
      if (url === '/admin/cards') return [{ id: 1, code: 'TCES-001' }, { id: 2, code: 'TCES-002' }, { id: 3, code: 'TC0S-005' }];
      if (url.startsWith('/admin/cards/next-code')) {
        if (url.includes('categoryId=1')) return { code: 'TC0S-006' };
        return { code: 'TCES-003' };
      }
      if (url.startsWith('/admin/cards/10') && url.includes('PUT')) return { ...mockCard };
      return {};
    });
  });

  it('renders reference card with timeType, category, tabs, and linked lookups', async () => {
    render(<CardEditorPage />);

    expect(await screen.findByDisplayValue('بطاقة التوجيه المدرسي')).toBeInTheDocument();
    expect(screen.getByText('TC_001')).toBeInTheDocument();

    // Check timeType select
    const timeTypeSelect = screen.getByLabelText(/طبيعة التوقيت/);
    expect(timeTypeSelect).toBeInTheDocument();
    expect((timeTypeSelect as HTMLSelectElement).value).toBe('TEMPORARY');

    // Check category select
    const categorySelect = screen.getByLabelText(/تصنيف البطاقة/);
    expect(categorySelect).toBeInTheDocument();
    expect((categorySelect as HTMLSelectElement).value).toBe('1');

    // Check runMonth and runWeek selects
    const monthSelect = screen.getByLabelText(/شهر الإنجاز الافتراضي/);
    expect(monthSelect).toBeInTheDocument();
    expect((monthSelect as HTMLSelectElement).value).toBe('10');

    const weekSelect = screen.getByLabelText(/أسبوع الإنجاز الافتراضي/);
    expect(weekSelect).toBeInTheDocument();
    expect((weekSelect as HTMLSelectElement).value).toBe('2');

    // Check tabs
    expect(screen.getByText('الخطوات والمراحل')).toBeInTheDocument();
    expect(screen.getByText('المعطيات والأهداف')).toBeInTheDocument();
    expect(screen.getByText('الوسائل والملاحظات')).toBeInTheDocument();

    // Initial tab is steps
    expect(screen.getByDisplayValue('الخطوة الأولى')).toBeInTheDocument();
  });

  it('switches to lookups tab and updates relations and saves card', async () => {
    const user = userEvent.setup();
    render(<CardEditorPage />);

    await screen.findByDisplayValue('بطاقة التوجيه المدرسي');

    // Switch to lookups tab
    const lookupsTab = screen.getByText('المعطيات والأهداف');
    await user.click(lookupsTab);

    // Verify selected audience tag is rendered and sub-objectives
    expect(await screen.findByText('تلاميذ السنة أولى ثانوي')).toBeInTheDocument();
    expect(screen.getByText('التعرف على مسالك التوجيه')).toBeInTheDocument();

    // Open audiences dropdown to select the second audience via SearchSelection
    const audienceCombobox = screen.getByText('تلاميذ السنة أولى ثانوي').closest('[role="combobox"]')!;
    await user.click(audienceCombobox);
    const parentsOption = await screen.findByRole('option', { name: /الأولياء/ });
    await user.click(parentsOption);

    // Switch to materials & feedback tab
    const materialsTab = screen.getByText('الوسائل والملاحظات');
    await user.click(materialsTab);

    const materialsInput = screen.getByLabelText(/الوسائل المادية/);
    await user.clear(materialsInput);
    await user.type(materialsInput, 'حواسيب ومسلاط');

    // Change timeType to PERMANENT
    const timeTypeSelect = screen.getByLabelText(/طبيعة التوقيت/);
    await user.selectOptions(timeTypeSelect, 'PERMANENT');

    // Save
    const saveBtn = screen.getAllByRole('button', { name: 'حفظ التعديلات' })[0]!;
    await user.click(saveBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/cards/10',
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"timeType":"PERMANENT"'),
        }),
      );
    });

    const putCall = mockApiFetch.mock.calls.find(
      (c) => c[0] === '/admin/cards/10' && c[1]?.method === 'PUT',
    );
    expect(putCall).toBeDefined();
    const sentBody = JSON.parse(putCall![1].body);
    expect(sentBody.timeType).toBe('PERMANENT');
    expect(sentBody.categoryId).toBe(1);
    expect(sentBody.runMonth).toBe(10);
    expect(sentBody.runWeek).toBe(2);
    expect(sentBody.defaultStartOffsetDays).toBeUndefined();
    expect(sentBody.defaultDurationDays).toBeUndefined();
    expect(sentBody.materielToots).toBe('حواسيب ومسلاط');
    expect(sentBody.audienceIds).toEqual([1, 2]);
  });

  it('auto-generates card code based on last number in DB and keeps code input disabled', async () => {
    const user = userEvent.setup();
    mockParamsId = 'new';
    render(<CardEditorPage />);

    // Wait for categories to load and code to auto-generate based on last DB number (TCES-002 -> TCES-003)
    const codeInput = (await screen.findByPlaceholderText('مثال: TCES-001')) as HTMLInputElement;
    expect(codeInput).toBeInTheDocument();
    expect(codeInput).toBeDisabled();
    expect(codeInput.value).toBe('TCES-003');

    // Verify auto-generate button exists
    const autoGenBtn = screen.getByRole('button', { name: /توليد تلقائي/ });
    expect(autoGenBtn).toBeInTheDocument();

    // Clicking RotateCcw auto-generate button regenerates based on last DB number
    await user.click(autoGenBtn);
    expect(codeInput.value).toBe('TCES-003');

    // Clicking Sparkles icon button also regenerates based on last DB number
    const sparklesBtn = screen.getByRole('button', { name: 'توليد رمز تلقائي' });
    await user.click(sparklesBtn);
    expect(codeInput.value).toBe('TCES-003');
  });

  it('updates card code based on last number when changing category (تصنيف البطاقة)', async () => {
    const user = userEvent.setup();
    mockParamsId = 'new';
    render(<CardEditorPage />);

    const codeInput = (await screen.findByPlaceholderText('مثال: TCES-001')) as HTMLInputElement;
    expect(codeInput).toBeDisabled();
    // Default preferred category is TCE (last number 2 in DB -> TCES-003)
    expect(codeInput.value).toBe('TCES-003');

    // Change category to التوجيه (code TC0, last number 5 in DB -> TC0S-006)
    const categorySelect = screen.getByLabelText(/تصنيف البطاقة/);
    await user.selectOptions(categorySelect, '1');
    expect(codeInput.value).toBe('TC0S-006');

    // Change category back to التقييم (code TCE, last number 2 in DB -> TCES-003)
    await user.selectOptions(categorySelect, '2');
    expect(codeInput.value).toBe('TCES-003');
  });

  it('renders الإدارة breadcrumb without a broken /admin link', async () => {
    render(<CardEditorPage />);

    expect(await screen.findByDisplayValue('بطاقة التوجيه المدرسي')).toBeInTheDocument();
    expect(screen.getByText('الإدارة')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'الإدارة' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'البطاقات المرجعية' })).toHaveAttribute('href', '/admin/cards');
  });

  it('uses structured CardStepTargetPicker when editing step kind and submits formatted target', async () => {
    const user = userEvent.setup();
    render(<CardEditorPage />);

    expect(await screen.findByDisplayValue('الخطوة الأولى')).toBeInTheDocument();

    const kindSelect = screen.getByLabelText(/نوع الإجراء/);
    await user.selectOptions(kindSelect, 'CHECK');

    const checkSelect = screen.getByLabelText('التحقق التلقائي');
    await user.selectOptions(checkSelect, 'grades.complete');

    const termSelect = screen.getByLabelText('الفصل الدراسي');
    await user.selectOptions(termSelect, 'T1');

    const saveBtn = screen.getAllByRole('button', { name: 'حفظ التعديلات' })[0]!;
    await user.click(saveBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/cards/10',
        expect.objectContaining({
          method: 'PUT',
        }),
      );
    });

    const putCall = mockApiFetch.mock.calls.find(
      (c) => c[0] === '/admin/cards/10' && c[1]?.method === 'PUT',
    );
    const sentBody = JSON.parse(putCall![1].body);
    expect(sentBody.steps[0].kind).toBe('CHECK');
    expect(sentBody.steps[0].target).toBe('grades.complete?term=T1');
  });
});
