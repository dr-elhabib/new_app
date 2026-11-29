import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminCardLookupsPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/admin/card-lookups',
  useSearchParams: () => new URLSearchParams(''),
}));

const mockApiFetch = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

const mockCategories = [
  { id: 1, nameAr: 'التوجيه', code: 'ORIENTATION', nameEn: 'Orientation' },
];
const mockAudiences = [
  { id: 1, nameAr: 'التلاميذ' },
];
const mockObjectives = [
  {
    id: 1,
    contentAr: 'إعلام التلاميذ بالمسارات المتاحة',
    subObjectives: [
      { id: 10, objectiveId: 1, contentAr: 'التعرف على مسالك التوجيه في الثانوي' },
    ],
  },
];
const mockHumanTools = [
  { id: 1, firstName: 'علي', lastName: 'محمد', address: 'الجزائر العاصمة' },
];
const mockOfficialTexts = [
  {
    id: 1,
    number: '12/2024',
    titleAr: 'منشور التوجيه المدرسي',
    date: '2024-01-15',
    categoryId: 1,
    fileUrl: 'https://example.com/12-2024.pdf',
    descriptionHtml: '<p>وصف المنشور</p>',
    category: { id: 1, nameAr: 'مناشير وزارية' },
  },
];
const mockOfficialTextCategories = [
  { id: 1, nameAr: 'مناشير وزارية' },
];

describe('Admin Card Lookups Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/admin/tc-categories') return mockCategories;
      if (url === '/admin/audiences') return mockAudiences;
      if (url === '/admin/general-objectives') return mockObjectives;
      if (url === '/admin/human-tools') return mockHumanTools;
      if (url === '/admin/official-texts') return mockOfficialTexts;
      if (url === '/admin/official-text-categories') return mockOfficialTextCategories;
      if (url.includes('/archive')) return { success: true };
      return {};
    });
  });

  it('renders breadcrumb, tabs, and lists categories by default', async () => {
    render(<AdminCardLookupsPage />);

    expect(await screen.findByRole('heading', { name: 'معطيات البطاقات' })).toBeInTheDocument();
    expect(screen.getAllByText(/تصنيفات البطاقات/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/الفئات المستهدفة/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/الأهداف العامة/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/الوسائل البشرية/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/النصوص الرسمية/)[0]).toBeInTheDocument();

    expect(await screen.findByText('التوجيه')).toBeInTheDocument();
    expect(screen.getByText('ORIENTATION')).toBeInTheDocument();
  });

  it('switches tabs and displays corresponding lookups', async () => {
    const user = userEvent.setup();
    render(<AdminCardLookupsPage />);

    await screen.findByText('التوجيه');
    const audienceTab = screen.getAllByText(/الفئات المستهدفة/)[0];
    await user.click(audienceTab!);

    expect(await screen.findByText('التلاميذ')).toBeInTheDocument();
  });

  it('opens confirm dialog and archives a lookup', async () => {
    const user = userEvent.setup();
    render(<AdminCardLookupsPage />);

    await screen.findByText('التوجيه');
    const archiveBtn = screen.getAllByTitle('أرشفة')[0];
    expect(archiveBtn).toBeDefined();
    await user.click(archiveBtn!);

    expect(screen.getByText(/هل أنت متأكد من رغبتك في أرشفة/)).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: 'تأكيد الأرشفة' });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/tc-categories/1/archive',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('renders hierarchical sub-objectives under general objectives and allows adding one', async () => {
    const user = userEvent.setup();
    render(<AdminCardLookupsPage />);

    await screen.findByText('التوجيه');
    const objectivesTab = screen.getAllByText(/الأهداف العامة/)[0];
    await user.click(objectivesTab!);

    expect(await screen.findByText('إعلام التلاميذ بالمسارات المتاحة')).toBeInTheDocument();
    expect(screen.getByText('التعرف على مسالك التوجيه في الثانوي')).toBeInTheDocument();

    const addSubBtn = screen.getByRole('button', { name: /إضافة هدف فرعي/ });
    await user.click(addSubBtn);

    expect(screen.getByRole('heading', { name: /إضافة هدف فرعي/ })).toBeInTheDocument();
    const input = screen.getByLabelText(/نص الهدف الفرعي/);
    await user.type(input, 'هدف فرعي جديد');

    const submitBtn = screen.getByRole('button', { name: 'حفظ' });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/admin/general-objectives/1/sub-objectives',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ contentAr: 'هدف فرعي جديد' }),
        }),
      );
    });
  });

  it('filters lookups with quick filters and official text category filter', async () => {
    const user = userEvent.setup();
    render(<AdminCardLookupsPage />);

    await screen.findByText('التوجيه');
    const withoutEnBtn = screen.getByRole('button', { name: /بدون اسم لاتيني/ });
    await user.click(withoutEnBtn);
    expect(screen.queryByText('التوجيه')).not.toBeInTheDocument();

    const resetBtn = screen.getByRole('button', { name: 'إعادة تعيين' });
    await user.click(resetBtn);
    expect(screen.getByText('التوجيه')).toBeInTheDocument();

    const textsTab = screen.getByRole('tab', { name: 'النصوص الرسمية' });
    await user.click(textsTab);
    expect(await screen.findByText('منشور التوجيه المدرسي')).toBeInTheDocument();

    const categorySelect = screen.getByLabelText('تصفية حسب الصنف');
    await user.selectOptions(categorySelect, '1');
    expect(screen.getByText('منشور التوجيه المدرسي')).toBeInTheDocument();

    const fileLink = screen.getByRole('link', { name: 'فتح الملف' });
    expect(fileLink).toHaveAttribute('href', 'https://example.com/12-2024.pdf');
    expect(fileLink).toHaveAttribute('target', '_blank');

    await user.click(screen.getByRole('button', { name: 'إضافة نص رسمي' }));
    expect(screen.getByLabelText('رابط الملف')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'محرر نصوص' })).toBeInTheDocument();
  });
});
