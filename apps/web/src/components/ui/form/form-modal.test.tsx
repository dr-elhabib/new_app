import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FormModal } from './form-modal';
import { FormIdentityStrip } from './form-identity-strip';

describe('FormModal', () => {
  it('renders title, year badge, tabs and footer; submits', async () => {
    const onSubmit = vi.fn((e) => e.preventDefault());
    render(
      <FormModal
        open
        onOpenChange={() => {}}
        title="إضافة تلميذ جديد"
        yearLabel="2026/2027"
        onSubmit={onSubmit}
        showSaveAndNew
        onSaveAndNew={() => {}}
        tabs={[{ id: 't1', label: 'الأساسية', content: <div>body</div> }]}
      />,
    );
    expect(screen.getByText('إضافة تلميذ جديد')).toBeInTheDocument();
    expect(screen.getByText('2026/2027')).toBeInTheDocument();
    expect(screen.getByText('حقول إجبارية', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ وإضافة آخر' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('hides حفظ وإضافة آخر when showSaveAndNew is false', () => {
    render(
      <FormModal open onOpenChange={() => {}} title="تعديل" onSubmit={(e) => e.preventDefault()}>
        <div>body</div>
      </FormModal>,
    );
    expect(screen.queryByRole('button', { name: 'حفظ وإضافة آخر' })).not.toBeInTheDocument();
  });
});

describe('FormIdentityStrip', () => {
  it('shows the placeholder when the name is empty', () => {
    render(<FormIdentityStrip name="" placeholder="اسم التلميذ الجديد…" />);
    expect(screen.getByText('اسم التلميذ الجديد…')).toBeInTheDocument();
  });

  it('shows the name when provided', () => {
    render(<FormIdentityStrip name="قحلة محمد" placeholder="—" />);
    expect(screen.getByText('قحلة محمد')).toBeInTheDocument();
  });
});
