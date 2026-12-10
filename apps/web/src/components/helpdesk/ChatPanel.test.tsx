import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HELPDESK_SUPPORT_SIGNATURE_AR } from '@oriachad/shared';
import { helpdeskService } from '@/services/helpdesk.service';
import { ChatPanel } from './ChatPanel';

describe('ChatPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends the page's help key with the message", async () => {
    vi.spyOn(helpdeskService, 'getChat').mockResolvedValueOnce({ messages: [] });
    const postSpy = vi.spyOn(helpdeskService, 'postChatMessage').mockResolvedValueOnce({
      id: 1,
      body: 'كيف أبدأ؟',
      createdAt: '2026-12-10T10:00:00.000Z',
      author: 'ADVISER',
      authorName: 'مستشار',
      helpScreenKey: 'grades.grid',
    });

    const user = userEvent.setup();
    render(<ChatPanel helpScreenKey="grades.grid" compact />);

    await waitFor(() =>
      expect(screen.getByText(/اطرح سؤالك الأول/)).toBeInTheDocument(),
    );

    await user.type(screen.getByPlaceholderText('اكتب رسالتك هنا…'), 'كيف أبدأ؟');
    await user.click(screen.getByRole('button', { name: 'إرسال' }));

    expect(postSpy).toHaveBeenCalledWith({
      body: 'كيف أبدأ؟',
      helpScreenKey: 'grades.grid',
    });
  });

  it('shows support messages signed «فريق الدعم»', async () => {
    vi.spyOn(helpdeskService, 'getChat').mockResolvedValueOnce({
      messages: [
        {
          id: 2,
          body: 'أهلاً بك',
          createdAt: '2026-12-10T10:00:00.000Z',
          author: 'SUPPORT',
          authorName: HELPDESK_SUPPORT_SIGNATURE_AR,
          helpScreenKey: null,
        },
      ],
    });

    render(<ChatPanel helpScreenKey={null} />);

    await waitFor(() =>
      expect(screen.getByText(HELPDESK_SUPPORT_SIGNATURE_AR)).toBeInTheDocument(),
    );
    expect(screen.getByText('أهلاً بك')).toBeInTheDocument();
  });
});
