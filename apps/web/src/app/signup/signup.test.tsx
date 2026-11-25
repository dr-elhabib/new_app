import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue([]),
  ApiClientError: class extends Error {},
}));

const { default: SignupPage } = await import('./page');

describe('SignupPage', () => {
  it('associates every select with its label', () => {
    render(<SignupPage />);
    expect(screen.getByLabelText('الولاية')).toBeInTheDocument();
    expect(screen.getByLabelText('البلدية')).toBeInTheDocument();
    expect(screen.getByLabelText('المؤسسة التعليمية')).toBeInTheDocument();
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
