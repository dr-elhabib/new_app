import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUrlParam } from './use-url-param';

const replace = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams('q=أمين'),
  useRouter: () => ({ replace }),
}));

function Probe() {
  const [q, setQ] = useUrlParam('q');
  return <input aria-label="بحث" value={q} onChange={(event) => setQ(event.target.value)} />;
}

describe('useUrlParam', () => {
  beforeEach(() => replace.mockClear());

  it('reads the current value from the URL', () => {
    render(<Probe />);
    expect(screen.getByLabelText('بحث')).toHaveValue('أمين');
  });

  it('writes the value to the URL and deletes it when cleared', () => {
    render(<Probe />);
    const input = screen.getByLabelText('بحث');

    fireEvent.change(input, { target: { value: 'سارة' } });

    const [firstUrl, firstOptions] = replace.mock.calls[0]!;
    expect(new URLSearchParams(firstUrl.split('?')[1]).get('q')).toBe('سارة');
    expect(firstOptions).toEqual({ scroll: false });

    fireEvent.change(input, { target: { value: '' } });
    expect(replace.mock.calls[1]?.[0]).toBe('/');
  });
});
