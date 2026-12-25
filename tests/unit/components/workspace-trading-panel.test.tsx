import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import enMessages from '@/messages/en.json';
import { WorkspaceTradingPanel } from '@/app/[locale]/(protected)/strategy-bot/workspace/_components/workspace-trading-panel';

function renderPanel() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <WorkspaceTradingPanel />
    </NextIntlClientProvider>,
  );
}

describe('WorkspaceTradingPanel', () => {
  it('renders 6 tabs', () => {
    renderPanel();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Positions (0)',
      'Open Orders (0)',
      'Order History',
      'Trade History',
      'Transaction History',
      'Position History',
    ]);
  });
  it('default selected positions', () => {
    renderPanel();
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]).toHaveAttribute('tabindex', '0');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');
  });
  it('positions headers and empty', () => {
    renderPanel();
    for (const h of [
      'Symbol',
      'Size',
      'Entry Price',
      'Break Even Price',
      'Mark Price',
      'Liq. Price',
      'Margin Ratio',
      'Unrealized PnL',
    ]) {
      expect(screen.getByRole('columnheader', { name: h })).toBeInTheDocument();
    }
    expect(screen.getByText('No open positions.')).toBeInTheDocument();
  });
  it('click order history', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('tab', { name: 'Order History' }));
    for (const h of ['Symbol', 'Type', 'Side', 'Price', 'Size', 'Filled', 'Status', 'Time']) {
      expect(screen.getByRole('columnheader', { name: h })).toBeInTheDocument();
    }
    expect(screen.getByText('No order history.')).toBeInTheDocument();
  });
  it('click transaction history', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('tab', { name: 'Transaction History' }));
    expect(screen.getByText('No transaction history.')).toBeInTheDocument();
  });
  it('keyboard', () => {
    renderPanel();
    const first = screen.getByRole('tab', { name: 'Positions (0)' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Open Orders (0)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // jump to last
    // focus current then End
    const active = screen
      .getAllByRole('tab')
      .find((t) => t.getAttribute('aria-selected') === 'true')!;
    fireEvent.keyDown(active, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Position History' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const active2 = screen
      .getAllByRole('tab')
      .find((t) => t.getAttribute('aria-selected') === 'true')!;
    fireEvent.keyDown(active2, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Positions (0)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
  it('disabled buttons wrapped', () => {
    renderPanel();
    const paper = screen.getByRole('button', { name: 'Paper Trade' });
    const bot = screen.getByRole('button', { name: 'Bot' });
    expect(paper).toBeDisabled();
    expect(bot).toBeDisabled();
    expect(paper.parentElement).toHaveAttribute('title', 'Coming soon.');
    expect(bot.parentElement).toHaveAttribute('title', 'Coming soon.');
  });
});
