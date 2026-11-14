import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OdooEmail } from './OdooEmail';
import { OdooPhone } from './OdooPhone';
import { OdooUrl } from './OdooUrl';

describe('OdooPhone', () => {
  it('renders phone input with LTR text direction and Phone icon', () => {
    render(<OdooPhone value="0550123456" placeholder="رقم الهاتف" />);
    const input = screen.getByPlaceholderText('رقم الهاتف') as HTMLInputElement;
    expect(input.value).toBe('0550123456');
    expect(input.dir).toBe('ltr');
  });

  it('calls onChange on typing digits', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooPhone value="" onChange={onChange} placeholder="الهاتف" />);
    const input = screen.getByPlaceholderText('الهاتف');
    await user.type(input, '0661');
    expect(onChange).toHaveBeenCalled();
  });

  it('renders actionable call button linking to tel:', () => {
    render(<OdooPhone value="0550123456" />);
    const callLink = screen.getByRole('link', { name: /اتصال/i });
    expect(callLink).toHaveAttribute('href', 'tel:0550123456');
  });

  it('triggers onCall callback if provided instead of default link', async () => {
    const onCall = vi.fn();
    const user = userEvent.setup();
    render(<OdooPhone value="0550123456" onCall={onCall} />);
    const callButton = screen.getByRole('button', { name: /اتصال/i });
    await user.click(callButton);
    expect(onCall).toHaveBeenCalledOnce();
  });
});

describe('OdooEmail', () => {
  it('renders email input with mail icon and mailto link', () => {
    render(<OdooEmail value="student@example.dz" placeholder="البريد الإلكتروني" />);
    const input = screen.getByPlaceholderText('البريد الإلكتروني') as HTMLInputElement;
    expect(input.value).toBe('student@example.dz');
    const mailLink = screen.getByRole('link', { name: /إرسال بريد/i });
    expect(mailLink).toHaveAttribute('href', 'mailto:student@example.dz');
  });

  it('triggers onSendEmail callback if provided', async () => {
    const onSend = vi.fn();
    const user = userEvent.setup();
    render(<OdooEmail value="test@test.com" onSendEmail={onSend} />);
    const sendButton = screen.getByRole('button', { name: /إرسال بريد/i });
    await user.click(sendButton);
    expect(onSend).toHaveBeenCalledOnce();
  });
});

describe('OdooUrl', () => {
  it('renders URL input with external link icon opening in new tab', () => {
    render(<OdooUrl value="https://example.dz" placeholder="الموقع" />);
    const input = screen.getByPlaceholderText('الموقع') as HTMLInputElement;
    expect(input.value).toBe('https://example.dz');
    const link = screen.getByRole('link', { name: /فتح الرابط/i });
    expect(link).toHaveAttribute('href', 'https://example.dz');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('updates value and calls onChange', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooUrl value="" onChange={onChange} placeholder="الموقع" />);
    await user.type(screen.getByPlaceholderText('الموقع'), 'https://');
    expect(onChange).toHaveBeenCalled();
  });
});
