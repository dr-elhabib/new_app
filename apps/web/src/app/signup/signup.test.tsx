import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SchoolType } from '@oriachad/shared';

const mockApiFetch = vi.fn().mockResolvedValue([]);

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => mockApiFetch(...args),
  ApiClientError: class extends Error {},
}));

const { default: SignupPage } = await import('./page');

describe('SignupPage', () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
    mockApiFetch.mockResolvedValue([]);
  });

  it('associates every select with its label', () => {
    render(<SignupPage />);
    expect(screen.getByLabelText('الولاية')).toBeInTheDocument();
    expect(screen.getByLabelText('البلدية')).toBeInTheDocument();
    expect(screen.getByLabelText('نوع المؤسسة')).toBeInTheDocument();
    expect(screen.getByLabelText('المؤسسة التعليمية')).toBeInTheDocument();
  });

  it('filters establishments by selected school type', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/establishments/wilayas') return ['وهران'];
      if (url.startsWith('/establishments/communes')) return ['وهران'];
      if (url.startsWith('/establishments?')) {
        return [
          { id: 1, name: 'ابتدائية النور', schoolType: SchoolType.PRIMARY },
          { id: 2, name: 'ثانوية الأمير عبد القادر', schoolType: SchoolType.SECONDARY },
        ];
      }
      return [];
    });

    render(<SignupPage />);

    const wilayaSelect = screen.getByLabelText('الولاية');
    await waitFor(() => expect(wilayaSelect).not.toBeDisabled());
    await user.selectOptions(wilayaSelect, 'وهران');

    const communeSelect = screen.getByLabelText('البلدية');
    await waitFor(() => expect(communeSelect).not.toBeDisabled());
    await user.selectOptions(communeSelect, 'وهران');

    const estSelect = screen.getByLabelText('المؤسسة التعليمية');
    await waitFor(() => expect(estSelect).not.toBeDisabled());
    expect(screen.getByRole('option', { name: 'ابتدائية النور (ابتدائي)' })).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'ثانوية الأمير عبد القادر (ثانوي)' }),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('نوع المؤسسة'), SchoolType.SECONDARY);

    expect(
      screen.queryByRole('option', { name: 'ابتدائية النور (ابتدائي)' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'ثانوية الأمير عبد القادر (ثانوي)' }),
    ).toBeInTheDocument();
  });

  it('shows the branding and the skip target', () => {
    render(<SignupPage />);
    expect(screen.getByText('أوريٌاشاد')).toHaveAttribute('translate', 'no');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
  });

  it('shows the establishment error on submit and focuses it', async () => {
    const user = userEvent.setup();
    render(<SignupPage />);
    await user.click(screen.getByRole('button', { name: 'تسجيل حساب' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('يرجى اختيار المؤسسة التعليمية');
    await waitFor(() => expect(document.activeElement).toBe(alert));
  });

  it('configures proper autocomplete attributes on all identity fields', () => {
    render(<SignupPage />);
    expect(screen.getByLabelText('الاسم واللقب')).toHaveAttribute('autoComplete', 'name');
    expect(screen.getByLabelText('رقم الهاتف')).toHaveAttribute('autoComplete', 'tel');
    expect(screen.getByLabelText('البريد الإلكتروني')).toHaveAttribute('autoComplete', 'email');
    expect(screen.getByLabelText('كلمة السر')).toHaveAttribute('autoComplete', 'new-password');
  });

  it('toggles password visibility, updates password requirements, and renders old logo', async () => {
    const user = userEvent.setup();
    render(<SignupPage />);

    const passwordInput = screen.getByLabelText('كلمة السر');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.type(passwordInput, 'Abc12345');
    const reqList = screen.getByRole('list', { name: 'شروط كلمة السر' });
    expect(reqList).toHaveTextContent('8 أحرف على الأقل');
    expect(reqList).toHaveTextContent('حرف واحد على الأقل');
    expect(reqList).toHaveTextContent('رقم واحد على الأقل');

    await user.click(screen.getByRole('button', { name: 'إظهار كلمة السر' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    expect(screen.getByAltText('شعار أوريٌاشاد')).toHaveAttribute('src', '/images/logo.png');
    expect(screen.getAllByRole('link', { name: 'تسجيل الدخول' })[0]).toHaveAttribute(
      'href',
      '/login',
    );
  });
});
