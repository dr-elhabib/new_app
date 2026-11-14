import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Calendar, FolderOpen, Heart } from 'lucide-react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { OdooEmptyState } from './OdooEmptyState';
import { OdooImageUploader } from './OdooImageUploader';
import { OdooProgressBar } from './OdooProgressBar';
import { OdooStatButton } from './OdooStatButton';
import * as OdooInputs from './index';

describe('OdooImageUploader', () => {
  it('renders fallback icon when src is absent', () => {
    render(<OdooImageUploader />);

    // Fallback user icon should be present, no img tag
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByTestId('image-uploader-fallback')).toBeInTheDocument();
  });

  it('renders image when src is provided', () => {
    render(
      <OdooImageUploader
        src="https://example.com/avatar.jpg"
        alt="صورة الطالب"
      />,
    );

    const img = screen.getByRole('img');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://example.com/avatar.jpg');
    expect(img).toHaveAttribute('alt', 'صورة الطالب');
  });

  it('supports circle and square shapes', () => {
    const { rerender } = render(
      <OdooImageUploader shape="circle" data-testid="uploader" />,
    );
    const containerCircle = screen.getByTestId('uploader');
    expect(containerCircle.className).toContain('rounded-full');

    rerender(<OdooImageUploader shape="square" data-testid="uploader" />);
    const containerSquare = screen.getByTestId('uploader');
    expect(containerSquare.className).toMatch(/rounded-(lg|xl)/);
  });

  it('renders action overlay with edit and delete buttons', () => {
    const onDelete = vi.fn();
    render(
      <OdooImageUploader
        src="https://example.com/avatar.jpg"
        onDelete={onDelete}
      />,
    );

    const editBtn = screen.getByRole('button', { name: /تغيير الصورة|تحميل الصورة/i });
    const deleteBtn = screen.getByRole('button', { name: /حذف الصورة/i });

    expect(editBtn).toBeInTheDocument();
    expect(deleteBtn).toBeInTheDocument();
  });

  it('triggers onDelete when delete button is clicked', async () => {
    const onDelete = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooImageUploader
        src="https://example.com/avatar.jpg"
        onDelete={onDelete}
      />,
    );

    const deleteBtn = screen.getByRole('button', { name: /حذف الصورة/i });
    await user.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('reads uploaded file as DataURL and calls onChange', async () => {
    const onChange = vi.fn();
    render(<OdooImageUploader onChange={onChange} />);

    const fileInput = screen.getByLabelText(/تحميل ملف صورة|تغيير الصورة/i, {
      selector: 'input[type="file"]',
    });

    const file = new File(['dummy-image-bytes'], 'avatar.png', { type: 'image/png' });

    // Mock FileReader behavior
    const originalFileReader = globalThis.FileReader;
    class MockFileReader {
      public result: string | null = null;
      public onload: (() => void) | null = null;
      public readAsDataURL(_blob: Blob) {
        this.result = 'data:image/png;base64,ZHVtbXktaW1hZ2UtYnl0ZXM=';
        setTimeout(() => {
          this.onload?.();
        }, 10);
      }
    }
    // @ts-expect-error mock implementation
    globalThis.FileReader = MockFileReader;

    try {
      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(onChange).toHaveBeenCalledWith(
          'data:image/png;base64,ZHVtbXktaW1hZ2UtYnl0ZXM=',
        );
      });
    } finally {
      globalThis.FileReader = originalFileReader;
    }
  });

  it('does not allow editing or deleting when disabled or readOnly', async () => {
    const onChange = vi.fn();
    const onDelete = vi.fn();
    const user = userEvent.setup();

    render(
      <OdooImageUploader
        src="https://example.com/avatar.jpg"
        onChange={onChange}
        onDelete={onDelete}
        disabled
      />,
    );

    const fileInput = screen.getByLabelText(/تحميل ملف صورة|تغيير الصورة/i, {
      selector: 'input[type="file"]',
    });
    expect(fileInput).toBeDisabled();

    const deleteBtn = screen.queryByRole('button', { name: /حذف الصورة/i });
    if (deleteBtn) {
      await user.click(deleteBtn);
      expect(onDelete).not.toHaveBeenCalled();
    }
  });

  it('uses specific CSS transitions and no transition-all', () => {
    const { container } = render(<OdooImageUploader src="https://example.com/avatar.jpg" />);
    const html = container.innerHTML;
    expect(html).not.toContain('transition-all');
  });
});

describe('OdooProgressBar', () => {
  it('renders progressbar with accessible attributes', () => {
    render(<OdooProgressBar value={45} max={100} label="اكتمال الملف" />);

    const bar = screen.getByRole('progressbar');
    expect(bar).toBeInTheDocument();
    expect(bar).toHaveAttribute('aria-valuenow', '45');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(screen.getByText('اكتمال الملف')).toBeInTheDocument();
  });

  it('calculates width percentage correctly', () => {
    render(<OdooProgressBar value={40} max={100} data-testid="progress-component" />);

    const fillIndicator = screen.getByTestId('progress-indicator');
    expect(fillIndicator).toHaveStyle({ width: '40%' });
  });

  it('clamps width percentage between 0 and 100', () => {
    const { rerender } = render(<OdooProgressBar value={150} max={100} />);
    expect(screen.getByTestId('progress-indicator')).toHaveStyle({ width: '100%' });

    rerender(<OdooProgressBar value={-20} max={100} />);
    expect(screen.getByTestId('progress-indicator')).toHaveStyle({ width: '0%' });
  });

  it('displays percentage text when showPercentage is true', () => {
    render(<OdooProgressBar value={75} max={100} showPercentage />);
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('applies semantic color thresholds (red/yellow/green)', () => {
    // Danger (< 33%)
    const { rerender } = render(<OdooProgressBar value={20} thresholds />);
    const indicatorLow = screen.getByTestId('progress-indicator');
    expect(indicatorLow.className).toMatch(/bg-(red-500|destructive)/);

    // Warning (33% - 66%)
    rerender(<OdooProgressBar value={50} thresholds />);
    const indicatorMid = screen.getByTestId('progress-indicator');
    expect(indicatorMid.className).toMatch(/bg-(amber-500|yellow-500)/);

    // Success (>= 67%)
    rerender(<OdooProgressBar value={85} thresholds />);
    const indicatorHigh = screen.getByTestId('progress-indicator');
    expect(indicatorHigh.className).toMatch(/bg-(emerald-500|green-500)/);
  });

  it('uses specific CSS transitions and no transition-all', () => {
    const { container } = render(<OdooProgressBar value={60} />);
    const html = container.innerHTML;
    expect(html).not.toContain('transition-all');
  });
});

describe('OdooStatButton', () => {
  it('renders stat count and label with Lucide icon', () => {
    render(
      <OdooStatButton
        icon={Calendar}
        count={4}
        label="مقابلات"
      />,
    );

    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('مقابلات')).toBeInTheDocument();
  });

  it('handles click callback', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooStatButton
        icon={Calendar}
        count="12"
        label="سجلات"
        onClick={onClick}
      />,
    );

    const btn = screen.getByRole('button');
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders as a link when href is provided', () => {
    render(
      <OdooStatButton
        icon={Calendar}
        count="7"
        label="متابعات"
        href="/casework/follow-ups"
      />,
    );

    const link = screen.getByRole('link');
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/casework/follow-ups');
  });

  it('supports disabled state', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooStatButton
        icon={Heart}
        count={0}
        label="نشاطات"
        onClick={onClick}
        disabled
      />,
    );

    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('uses specific CSS transitions and no transition-all', () => {
    const { container } = render(
      <OdooStatButton icon={Calendar} count={5} label="حالات" />,
    );
    expect(container.innerHTML).not.toContain('transition-all');
  });
});

describe('OdooEmptyState', () => {
  it('renders title and description', () => {
    render(
      <OdooEmptyState
        title="لا توجد سجلات"
        description="لم يتم العثور على أي بيانات مطابقة."
      />,
    );

    expect(screen.getByText('لا توجد سجلات')).toBeInTheDocument();
    expect(screen.getByText('لم يتم العثور على أي بيانات مطابقة.')).toBeInTheDocument();
  });

  it('renders custom icon', () => {
    render(
      <OdooEmptyState
        icon={FolderOpen}
        title="المجلد فارغ"
      />,
    );

    expect(screen.getByTestId('empty-state-icon')).toBeInTheDocument();
  });

  it('renders action button and triggers onAction callback', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooEmptyState
        title="لا توجد بيانات"
        actionLabel="إضافة عنصر جديد"
        onAction={onAction}
      />,
    );

    const actionBtn = screen.getByRole('button', { name: 'إضافة عنصر جديد' });
    expect(actionBtn).toBeInTheDocument();

    await user.click(actionBtn);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('renders secondary action button when provided', async () => {
    const onSecondary = vi.fn();
    const user = userEvent.setup();
    render(
      <OdooEmptyState
        title="لا توجد بيانات"
        actionLabel="إنشاء"
        onAction={vi.fn()}
        secondaryActionLabel="استيراد بيانات"
        onSecondaryAction={onSecondary}
      />,
    );

    const secondaryBtn = screen.getByRole('button', { name: 'استيراد بيانات' });
    await user.click(secondaryBtn);
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  it('uses specific CSS transitions and no transition-all', () => {
    const { container } = render(
      <OdooEmptyState
        title="فارغ"
        actionLabel="تحديث"
        onAction={vi.fn()}
      />,
    );
    expect(container.innerHTML).not.toContain('transition-all');
  });
});

describe('Barrel Export index.ts', () => {
  it('exports all 14 input & display components and primitives', () => {
    // 14 inputs + Task 4 primitives
    expect(OdooInputs.OdooInput).toBeDefined();
    expect(OdooInputs.OdooTextarea).toBeDefined();
    expect(OdooInputs.OdooMonetary).toBeDefined();
    expect(OdooInputs.OdooPercentage).toBeDefined();
    expect(OdooInputs.OdooBooleanToggle).toBeDefined();
    expect(OdooInputs.OdooPriority).toBeDefined();
    expect(OdooInputs.OdooColorPicker).toBeDefined();
    expect(OdooInputs.OdooCopyButton).toBeDefined();
    expect(OdooInputs.OdooBadgeSelect).toBeDefined();
    expect(OdooInputs.OdooRadioGroup).toBeDefined();
    expect(OdooInputs.OdooMany2ManyTags).toBeDefined();
    expect(OdooInputs.OdooMany2One).toBeDefined();
    expect(OdooInputs.OdooDate).toBeDefined();
    expect(OdooInputs.OdooDateRange).toBeDefined();
    // Task 4 additions
    expect(OdooInputs.OdooImageUploader).toBeDefined();
    expect(OdooInputs.OdooProgressBar).toBeDefined();
    expect(OdooInputs.OdooStatButton).toBeDefined();
    expect(OdooInputs.OdooEmptyState).toBeDefined();
  });
});
