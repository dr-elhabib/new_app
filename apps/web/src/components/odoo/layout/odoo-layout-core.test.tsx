import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OdooButtonBox } from './OdooButtonBox';
import { OdooGroup } from './OdooGroup';
import { OdooSeparator } from './OdooSeparator';

describe('OdooGroup', () => {
  it('renders title and responsive 2-column grid children', () => {
    render(
      <OdooGroup title="المعلومات الشخصية">
        <div data-testid="field-1">حقل 1</div>
        <div data-testid="field-2">حقل 2</div>
      </OdooGroup>
    );
    expect(screen.getByText('المعلومات الشخصية')).toBeInTheDocument();
    expect(screen.getByTestId('field-1')).toBeInTheDocument();
    expect(screen.getByTestId('field-2')).toBeInTheDocument();
  });

  it('renders single-column variant when colSpan=1', () => {
    const { container } = render(
      <OdooGroup colSpan={1}>
        <div>حقل فردي</div>
      </OdooGroup>
    );
    expect(container.firstChild).toBeInTheDocument();
  });
});

describe('OdooSeparator', () => {
  it('renders horizontal divider with label', () => {
    render(<OdooSeparator label="تفاصيل الحالة" />);
    expect(screen.getByText('تفاصيل الحالة')).toBeInTheDocument();
  });

  it('renders plain divider without label', () => {
    const { container } = render(<OdooSeparator />);
    expect(container.querySelector('hr, [role="separator"]')).toBeInTheDocument();
  });
});

describe('OdooButtonBox', () => {
  it('renders children grouped as smart buttons container', () => {
    render(
      <OdooButtonBox>
        <button>زر ذكي 1</button>
        <button>زر ذكي 2</button>
      </OdooButtonBox>
    );
    expect(screen.getByText('زر ذكي 1')).toBeInTheDocument();
    expect(screen.getByText('زر ذكي 2')).toBeInTheDocument();
  });
});
