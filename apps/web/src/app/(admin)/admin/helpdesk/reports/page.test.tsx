import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminHelpdeskService } from '@/services/admin-helpdesk.service';
import AdminHelpdeskReportsPage from './page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe('AdminHelpdeskReportsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('inbox passes filters to the service', async () => {
    const spy = vi
      .spyOn(adminHelpdeskService, 'listReports')
      .mockResolvedValue({ items: [], total: 0 });

    const user = userEvent.setup();
    render(<AdminHelpdeskReportsPage />);

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));

    await user.click(screen.getByRole('button', { name: 'فلاتر تقنية' }));
    await user.type(screen.getByPlaceholderText('رمز الخطأ (مثال: UNKNOWN)'), 'VALIDATION');
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(
        expect.objectContaining({ errorCode: 'VALIDATION', archived: false }),
      ),
    );
  });
});
