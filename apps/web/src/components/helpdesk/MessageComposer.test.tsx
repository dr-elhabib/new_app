import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MessageComposer } from './MessageComposer';

describe('MessageComposer', () => {
  it('refuses a 4th image', async () => {
    const user = userEvent.setup();
    render(<MessageComposer maxLength={5000} allowImages onSend={vi.fn()} />);

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const files = [1, 2, 3, 4].map(
      (i) => new File(['x'], `img-${i}.png`, { type: 'image/png' }),
    );
    await user.upload(input, files);

    expect(screen.getByRole('alert')).toHaveTextContent('3 صور');
  });
});
