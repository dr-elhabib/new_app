import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu';

describe('DropdownMenu', () => {
  it('relies on Popper sideOffset instead of hardcoded absolute mt-2', async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>فتح القائمة</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>عنصر 1</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    await user.click(screen.getByRole('button', { name: 'فتح القائمة' }));
    const menu = screen.getByRole('menu');
    expect(menu.className).not.toMatch(/\bmt-2\b/);
    expect(menu.className).not.toMatch(/\babsolute\b/);
    expect(menu.className).toMatch(/z-50 min-w-\[10rem\]/);
  });
});
