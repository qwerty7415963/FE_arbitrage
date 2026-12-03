import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import enMessages from '@/messages/en.json';
import { useThemeStore } from '@/lib/stores/theme';
import { ThemeToggle } from '@/components/shared/theme/theme-toggle';

beforeEach(() => {
  useThemeStore.getState().setMode('dark');
});

afterEach(() => cleanup());

describe('ThemeToggle', () => {
  it('opens a single menu and switches mode', async () => {
    const user = userEvent.setup();
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <ThemeToggle />
      </NextIntlClientProvider>,
    );

    expect(screen.getAllByRole('button')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Toggle theme' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Light' }));

    expect(useThemeStore.getState().mode).toBe('light');
  });
});
