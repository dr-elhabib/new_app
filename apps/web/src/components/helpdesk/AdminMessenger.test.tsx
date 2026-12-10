import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminHelpdeskService } from '@/services/admin-helpdesk.service';
import { AdminMessenger } from './AdminMessenger';

describe('AdminMessenger', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads chats, displays selected thread, and sends a reply', async () => {
    Element.prototype.scrollIntoView = vi.fn();

    vi.spyOn(adminHelpdeskService, 'listReports').mockResolvedValue({
      items: [],
      total: 0,
    });
    vi.spyOn(adminHelpdeskService, 'listChats').mockResolvedValueOnce([
      {
        adviserId: 10,
        adviserName: 'أحمد المستشار',
        establishmentName: 'ثانوية الأمل',
        lastMessageAt: '2026-12-10T10:00:00.000Z',
        lastMessagePreview: 'مرحبا',
        unread: true,
      },
    ]);
    vi.spyOn(adminHelpdeskService, 'getChat').mockResolvedValueOnce({
      messages: [
        {
          id: 1,
          body: 'كيف أستورد النقاط؟',
          createdAt: '2026-12-10T10:00:00.000Z',
          author: 'ADVISER',
          authorName: 'أحمد المستشار',
          helpScreenKey: 'grades.import',
        },
      ],
    });
    const postSpy = vi
      .spyOn(adminHelpdeskService, 'postChatMessage')
      .mockResolvedValueOnce({
        id: 2,
        body: 'من صفحة استيراد النقاط',
        createdAt: '2026-12-10T10:01:00.000Z',
        author: 'SUPPORT',
        authorName: 'مدير النظام',
        helpScreenKey: null,
      });

    const user = userEvent.setup();
    render(<AdminMessenger />);

    await waitFor(() =>
      expect(screen.getByText('كيف أستورد النقاط؟')).toBeInTheDocument(),
    );
    expect(screen.getAllByText('grades.import').length).toBeGreaterThanOrEqual(1);

    await user.type(
      screen.getByPlaceholderText(/اكتب رسالتك هنا/),
      'من صفحة استيراد النقاط',
    );
    await user.click(screen.getByRole('button', { name: 'إرسال' }));

    expect(postSpy).toHaveBeenCalledWith(10, 'من صفحة استيراد النقاط');
    expect(await screen.findAllByText('من صفحة استيراد النقاط')).toHaveLength(2);
  });
});
