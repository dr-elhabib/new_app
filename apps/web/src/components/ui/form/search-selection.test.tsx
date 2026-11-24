import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchSelection, type SearchSelectionOption } from './search-selection';
import { apiFetch } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

const sampleOptions: SearchSelectionOption[] = [
  { value: '1', label: 'أولى ثانوي علوم وتكنولوجيا 1', badge: '1AS-ST1' },
  { value: '2', label: 'ثانية ثانوي علوم تجريبية 1', badge: '2AS-SE1' },
  { value: '3', label: 'ثالثة ثانوي رياضيات 1', badge: '3AS-M1' },
];

describe('SearchSelection Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Single Mode (Dropdown Variant)', () => {
    it('renders with placeholder and opens dropdown on click', async () => {
      render(
        <SearchSelection
          placeholder="اختر القسم المطلوب…"
          options={sampleOptions}
          loadInitial={false}
        />,
      );

      expect(screen.getByText('اختر القسم المطلوب…')).toBeInTheDocument();

      const combobox = screen.getByRole('combobox');
      await userEvent.click(combobox);

      expect(screen.getByRole('searchbox')).toBeInTheDocument();
      expect(screen.getByText('أولى ثانوي علوم وتكنولوجيا 1')).toBeInTheDocument();
      expect(screen.getByText('ثانية ثانوي علوم تجريبية 1')).toBeInTheDocument();
    });

    it('selects option on click and calls onChange with value and option', async () => {
      const onChange = vi.fn();

      render(
        <SearchSelection
          placeholder="اختر القسم المطلوب…"
          options={sampleOptions}
          onChange={onChange}
          loadInitial={false}
        />,
      );

      const combobox = screen.getByRole('combobox');
      await userEvent.click(combobox);

      const option = screen.getByText('ثانية ثانوي علوم تجريبية 1');
      await userEvent.click(option);

      expect(onChange).toHaveBeenCalledWith(
        '2',
        expect.objectContaining({ value: '2', label: 'ثانية ثانوي علوم تجريبية 1' }),
      );
    });

    it('executes backend search via onSearch with debouncing', async () => {
      const mockSearch = vi.fn().mockResolvedValue([
        { value: '10', label: 'طالب محمد علي', badge: '2008-01' },
      ]);

      render(
        <SearchSelection
          onSearch={mockSearch}
          placeholder="ابحث عن طالب…"
          debounceMs={50}
          loadInitial={false}
        />,
      );

      const combobox = screen.getByRole('combobox');
      await userEvent.click(combobox);

      const searchInput = screen.getByRole('searchbox');
      await userEvent.type(searchInput, 'محمد');

      await waitFor(() => {
        expect(mockSearch).toHaveBeenCalledWith('محمد');
      });

      expect(await screen.findByText('طالب محمد علي')).toBeInTheDocument();
    });

    it('executes backend search via searchEndpoint', async () => {
      mockApiFetch.mockResolvedValueOnce([
        { id: 42, code: '2AS-TM1', nameAr: 'ثانية ثانوي تقني رياضي 1' },
      ]);

      render(
        <SearchSelection
          searchEndpoint="/classes"
          searchParam="q"
          mapItem={(item: { id: number; code: string; nameAr: string }) => ({
            value: item.id,
            label: item.nameAr,
            badge: item.code,
          })}
          debounceMs={50}
          loadInitial={false}
        />,
      );

      const combobox = screen.getByRole('combobox');
      await userEvent.click(combobox);

      const searchInput = screen.getByRole('searchbox');
      await userEvent.type(searchInput, 'تقني');

      await waitFor(() => {
        expect(mockApiFetch).toHaveBeenCalledWith('/classes?q=%D8%AA%D9%82%D9%86%D9%8A');
      });

      expect(await screen.findByText('ثانية ثانوي تقني رياضي 1')).toBeInTheDocument();
    });

    it('clears selection when clear button is clicked', async () => {
      const onChange = vi.fn();

      render(
        <SearchSelection
          value="2"
          options={sampleOptions}
          onChange={onChange}
          clearable
          loadInitial={false}
        />,
      );

      expect(screen.getByText('ثانية ثانوي علوم تجريبية 1')).toBeInTheDocument();

      const clearBtn = screen.getByRole('button', { name: 'مسح الاختيار' });
      await userEvent.click(clearBtn);

      expect(onChange).toHaveBeenCalledWith(null, undefined);
    });
  });

  describe('Multiple Mode (Dropdown & Tags)', () => {
    it('renders selected values as removable tags', async () => {
      const onChange = vi.fn();

      render(
        <SearchSelection
          mode="multiple"
          value={['1', '2']}
          options={sampleOptions}
          onChange={onChange}
          loadInitial={false}
        />,
      );

      expect(screen.getByText('أولى ثانوي علوم وتكنولوجيا 1')).toBeInTheDocument();
      expect(screen.getByText('ثانية ثانوي علوم تجريبية 1')).toBeInTheDocument();

      const removeBtn = screen.getByRole('button', { name: 'إزالة أولى ثانوي علوم وتكنولوجيا 1' });
      await userEvent.click(removeBtn);

      expect(onChange).toHaveBeenCalledWith(['2'], expect.any(Array));
    });

    it('supports keyboard navigation in dropdown list', async () => {
      const onChange = vi.fn();

      render(
        <SearchSelection
          options={sampleOptions}
          onChange={onChange}
          loadInitial={false}
        />,
      );

      const combobox = screen.getByRole('combobox');
      await userEvent.click(combobox);

      const searchInput = screen.getByRole('searchbox');
      await userEvent.type(searchInput, '{arrowdown}');
      await userEvent.type(searchInput, '{enter}');

      expect(onChange).toHaveBeenCalledWith('1', expect.objectContaining({ value: '1' }));
    });
  });

  describe('Pills Variant (Inline Search & Cards)', () => {
    it('renders inline search and interactive pills with selection toggle', async () => {
      const onChange = vi.fn();

      render(
        <SearchSelection
          mode="multiple"
          variant="pills"
          value={['1']}
          options={sampleOptions}
          onChange={onChange}
          loadInitial={false}
        />,
      );

      expect(screen.getByRole('searchbox')).toBeInTheDocument();
      expect(screen.getByText('تم تحديد 1 عنصر')).toBeInTheDocument();

      const secondClassPill = screen.getByRole('button', { name: /ثانية ثانوي علوم تجريبية 1/ });
      await userEvent.click(secondClassPill);

      expect(onChange).toHaveBeenCalledWith(['1', '2'], expect.any(Array));
    });

    it('filters pills live via search input', async () => {
      render(
        <SearchSelection
          mode="multiple"
          variant="pills"
          options={sampleOptions}
          debounceMs={20}
          loadInitial={false}
        />,
      );

      const searchInput = screen.getByRole('searchbox');
      await userEvent.type(searchInput, 'رياضيات');

      await waitFor(() => {
        expect(screen.queryByText('أولى ثانوي علوم وتكنولوجيا 1')).not.toBeInTheDocument();
      });
      expect(screen.getByText('ثالثة ثانوي رياضيات 1')).toBeInTheDocument();
    });

    it('handles select all and clear all actions', async () => {
      const onChange = vi.fn();

      render(
        <SearchSelection
          mode="multiple"
          variant="pills"
          value={['1']}
          options={sampleOptions}
          onChange={onChange}
          loadInitial={false}
        />,
      );

      const clearAllBtn = screen.getByRole('button', { name: 'مسح الكل' });
      await userEvent.click(clearAllBtn);
      expect(onChange).toHaveBeenCalledWith([], []);

      const selectAllBtn = screen.getByRole('button', { name: /تحديد النتائج/ });
      await userEvent.click(selectAllBtn);
      expect(onChange).toHaveBeenCalledWith(['1', '2', '3'], expect.any(Array));
    });
  });
});
