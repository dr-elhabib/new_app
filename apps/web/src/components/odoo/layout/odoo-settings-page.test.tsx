import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { OdooSettingsPage } from './OdooSettingsPage';

describe('OdooSettingsPage', () => {
  const sections = [
    { id: 'general', title: 'عام', content: <div>إعدادات عامة</div> },
    { id: 'security', title: 'الأمان', content: <div>إعدادات الأمان</div> },
  ];

  it('renders sections and navigation rail', () => {
    render(<OdooSettingsPage sections={sections} />);
    expect(screen.getAllByText('عام').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('الأمان').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('إعدادات عامة')).toBeInTheDocument();
    expect(screen.getByText('إعدادات الأمان')).toBeInTheDocument();
  });

  it('filters visible sections based on search query', async () => {
    const user = userEvent.setup();
    render(<OdooSettingsPage sections={sections} searchable />);
    const searchInput = screen.getByPlaceholderText(/بحث في الإعدادات/i);
    await user.type(searchInput, 'أمان');
    expect(screen.getByText('إعدادات الأمان')).toBeInTheDocument();
    expect(screen.queryByText('إعدادات عامة')).toBeNull();
  });
});
