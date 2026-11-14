import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OdooApproval } from './OdooApproval';
import { OdooCountdownTimer } from './OdooCountdownTimer';

describe('OdooApproval', () => {
  const sampleApprover = {
    name: 'سفيان مرابط',
    role: 'المدير المالي',
  };

  it('renders approver details and pending status with action buttons', () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();

    render(
      <OdooApproval
        approver={sampleApprover}
        status="pending"
        onApprove={onApprove}
        onReject={onReject}
      />
    );

    expect(screen.getByText('سفيان مرابط')).toBeInTheDocument();
    expect(screen.getByText('المدير المالي')).toBeInTheDocument();
    expect(screen.getByText('قيد الانتظار')).toBeInTheDocument();

    const approveBtn = screen.getByRole('button', { name: /موافقة|اعتماد/i });
    const rejectBtn = screen.getByRole('button', { name: /رفض/i });

    fireEvent.click(approveBtn);
    expect(onApprove).toHaveBeenCalled();

    fireEvent.click(rejectBtn);
    expect(onReject).toHaveBeenCalled();
  });

  it('renders approved status and hides action buttons when resolved or readOnly', () => {
    render(
      <OdooApproval
        approver={sampleApprover}
        status="approved"
        timestamp="2026-11-14 10:30"
      />
    );

    expect(screen.getByText('معتمد')).toBeInTheDocument();
    expect(screen.getByText(/2026-11-14 10:30/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /موافقة|اعتماد/i })).toBeNull();
  });
});

describe('OdooCountdownTimer', () => {
  it('calculates remaining time and renders formatted countdown badge', () => {
    // 2 days in future
    const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 3600 * 1000);
    render(<OdooCountdownTimer targetDate={futureDate} label="الموعد النهائي" />);

    expect(screen.getByText('الموعد النهائي')).toBeInTheDocument();
    // Should display days and hours
    expect(screen.getByText(/2 يوم|يومان|2d/i)).toBeInTheDocument();
  });

  it('renders expired status when targetDate is in the past and calls onExpire', () => {
    const pastDate = new Date(Date.now() - 10000);
    const onExpire = vi.fn();
    render(<OdooCountdownTimer targetDate={pastDate} onExpire={onExpire} />);

    expect(screen.getByText(/منتهي/i)).toBeInTheDocument();
    expect(onExpire).toHaveBeenCalled();
  });
});
