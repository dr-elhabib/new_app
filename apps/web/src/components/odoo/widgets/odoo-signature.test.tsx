import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooSignature } from './OdooSignature';

describe('OdooSignature', () => {
  it('renders signature canvas and clear button in interactive mode', () => {
    const { container } = render(<OdooSignature />);
    expect(container.querySelector('canvas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /مسح التوقيع/i })).toBeInTheDocument();
  });

  it('calls onChange with null when clear button is clicked', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooSignature value="data:image/png;base64,sample" onChange={onChange} />);
    const clearBtn = screen.getByRole('button', { name: /مسح التوقيع/i });
    await user.click(clearBtn);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('renders image preview and hides canvas in readOnly mode with value', () => {
    const { container } = render(
      <OdooSignature value="data:image/png;base64,sample" readOnly />
    );
    expect(screen.getByRole('img', { name: /توقيع/i })).toBeInTheDocument();
    expect(container.querySelector('canvas')).toBeNull();
    expect(screen.queryByRole('button', { name: /مسح التوقيع/i })).toBeNull();
  });
});
