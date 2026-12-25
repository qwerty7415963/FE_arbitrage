import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { BacktestResults } from '@/components/shared/strategy-bot/backtest-results';
import enMessages from '@/messages/en.json';
import {
  sampleBacktestFailed,
  sampleBacktestPending,
  sampleBacktestResult,
} from '../../fixtures/strategy-bot/sample';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

function renderResults(result: React.ComponentProps<typeof BacktestResults>['result']) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <BacktestResults result={result} />
    </NextIntlClientProvider>,
  );
}

describe('BacktestResults', () => {
  it('renders metrics, equity chart and trades', () => {
    renderResults(sampleBacktestResult);
    expect(screen.getByRole('heading', { name: 'Backtest result' })).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('+12.40%')).toBeInTheDocument();
    expect(screen.getByText('62.50%')).toBeInTheDocument();
    expect(screen.getByText('4.30%')).toBeInTheDocument();
    expect(screen.getByText('1.85')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Equity curve' })).toBeInTheDocument();
    expect(screen.getAllByText('BTCUSDT')).toHaveLength(4);
    expect(screen.getAllByText('Buy')).toHaveLength(2);
    expect(screen.getAllByText('Sell')).toHaveLength(2);
    expect(screen.getByText('+$56.22')).toBeInTheDocument();
    expect(screen.getByText('+$166.2')).toBeInTheDocument();
  });

  it('renders empty states for trades and equity', () => {
    renderResults({
      ...sampleBacktestResult,
      equity: [],
      trades: [],
    });
    expect(screen.getByText('No equity points returned.')).toBeInTheDocument();
    expect(screen.getByText('No trades were executed in this run.')).toBeInTheDocument();
  });

  it('renders the failed run state without metrics', () => {
    renderResults(sampleBacktestFailed);
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('This backtest run failed.')).toBeInTheDocument();
    expect(screen.queryByText('Metrics')).not.toBeInTheDocument();
  });

  it('renders the pending run state', () => {
    renderResults(sampleBacktestPending);
    expect(screen.getByText('Running')).toBeInTheDocument();
    expect(
      screen.getByText('Backtest is still running. This page refreshes automatically.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Metrics')).not.toBeInTheDocument();
  });
});
