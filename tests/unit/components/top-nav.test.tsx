import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import enMessages from '@/messages/en.json';

const mocks = vi.hoisted(() => ({
  pathname: '/en/traders/overview',
  copyTradeEnabled: true,
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/hooks/use-feature-flags', () => ({
  useCopyTradeFeature: () => ({ copyTradeEnabled: mocks.copyTradeEnabled }),
}));

import { TopNav } from '@/components/shared/layout/header/top-nav';

function renderTopNav() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <TopNav />
    </NextIntlClientProvider>,
  );
}

describe('TopNav', () => {
  beforeEach(() => {
    mocks.pathname = '/en/traders/overview';
    mocks.copyTradeEnabled = true;
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the 4 primary links with labels and hrefs', () => {
    renderTopNav();

    const links = within(screen.getByRole('navigation', { name: 'Main navigation' })).getAllByRole(
      'link',
    );
    expect(links.map((link) => link.textContent)).toEqual([
      'Overview',
      'Trader Scanner',
      'Funding Arbitrage',
      'Watchlist',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/traders/overview',
      '/traders',
      '/funding-arbitrage',
      '/groups',
    ]);
  });

  it('marks only the matching link with aria-current on a locale-prefixed route', () => {
    renderTopNav();

    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    for (const name of ['Trader Scanner', 'Funding Arbitrage', 'Watchlist']) {
      expect(screen.getByRole('link', { name })).not.toHaveAttribute('aria-current');
    }
  });

  it('renders the More trigger inactive on a primary route and opens the 3 items', async () => {
    const user = userEvent.setup();
    renderTopNav();

    const trigger = screen.getByRole('button', { name: 'More' });
    expect(trigger).toHaveAttribute('data-active', 'false');
    expect(trigger).not.toHaveAttribute('aria-current');

    await user.click(trigger);

    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Copy trade',
      'Strategy Bot',
      'Settings',
    ]);
  });

  it('marks the More trigger active and the active item on a More route', async () => {
    mocks.pathname = '/en/strategy-bot/abc';
    const user = userEvent.setup();
    renderTopNav();

    const trigger = screen.getByRole('button', { name: 'More' });
    expect(trigger).toHaveAttribute('data-active', 'true');

    await user.click(trigger);

    const strategyBot = await screen.findByRole('menuitem', { name: 'Strategy Bot' });
    expect(strategyBot).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('menuitem', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  it('hides Copy trade when the flag is off and skips it in active detection', async () => {
    mocks.copyTradeEnabled = false;
    mocks.pathname = '/en/traders/overview';
    const user = userEvent.setup();
    renderTopNav();

    await user.click(screen.getByRole('button', { name: 'More' }));

    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Strategy Bot', 'Settings']);
    expect(screen.queryByRole('menuitem', { name: 'Copy trade' })).toBeNull();
  });

  it('shows all 3 More items when the flag is on or pending', async () => {
    mocks.copyTradeEnabled = true;
    renderTopNav();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'More' }));
    expect(await screen.findAllByRole('menuitem')).toHaveLength(3);
  });
});
