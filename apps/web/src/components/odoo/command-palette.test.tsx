import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from './CommandPalette';

const pushMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

const apiFetchMock = vi.fn();
vi.mock('@/lib/api', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  ApiClientError: class extends Error {},
}));

describe('CommandPalette', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders quick navigation links when open and query is empty', async () => {
    const onOpenChange = vi.fn();
    render(<CommandPalette open={true} onOpenChange={onOpenChange} />);

    expect(screen.getByPlaceholderText(/ابحث عن تلميذ أو قسم أو صفحة…/)).toBeInTheDocument();
    expect(screen.getByText('لوحة التحكم')).toBeInTheDocument();
    expect(screen.getByText('قائمة التلاميذ')).toBeInTheDocument();
    expect(screen.getByText('المقابلات الفردية')).toBeInTheDocument();
  });

  it('searches students when query is entered and navigates on select', async () => {
    apiFetchMock.mockResolvedValue({
      items: [
        {
          id: 42,
          fullName: 'أمين بن يحيى',
          classCode: '4م1',
          matricule: '2024-0042',
        },
      ],
      total: 1,
    });

    const onOpenChange = vi.fn();
    const user = userEvent.setup();

    render(<CommandPalette open={true} onOpenChange={onOpenChange} />);

    const searchInput = screen.getByPlaceholderText(/ابحث عن تلميذ أو قسم أو صفحة…/);
    await user.type(searchInput, 'أمين');

    await waitFor(() => {
      expect(screen.getByText('أمين بن يحيى')).toBeInTheDocument();
    });
    expect(screen.getByText('4م1')).toBeInTheDocument();

    const studentItem = screen.getByText('أمين بن يحيى');
    await user.click(studentItem);

    expect(pushMock).toHaveBeenCalledWith('/students/42');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
