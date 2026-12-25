import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BacktestForm } from '@/components/shared/strategy-bot/backtest-form';
import * as strategyService from '@/services/strategyBot';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthStore } from '@/lib/stores/auth';
import enMessages from '@/messages/en.json';
import {
  SB_INSTRUMENT_ID,
  SB_STRATEGY_ID,
  SB_VENUE_ID,
  sampleBacktestResult,
} from '../../fixtures/strategy-bot/sample';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

vi.mock('@/services/strategyBot', () => ({
  runBacktest: vi.fn(),
}));

function renderForm(props: Partial<React.ComponentProps<typeof BacktestForm>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onSuccess = props.onSuccess ?? vi.fn();
  const utils = render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <BacktestForm
          strategyId={SB_STRATEGY_ID}
          defaultSymbol="BTCUSDT"
          artifactReady
          onSuccess={onSuccess}
          {...props}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return { ...utils, onSuccess };
}

function fillValid() {
  fireEvent.change(screen.getByLabelText('Venue ID'), { target: { value: SB_VENUE_ID } });
  fireEvent.change(screen.getByLabelText('Instrument ID'), {
    target: { value: SB_INSTRUMENT_ID },
  });
  fireEvent.change(screen.getByLabelText('From (UTC)'), { target: { value: '2026-12-01T00:00' } });
  fireEvent.change(screen.getByLabelText('To (UTC)'), { target: { value: '2026-12-08T00:00' } });
}

describe('BacktestForm', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toast.showError.mockReset();
    toast.showSuccess.mockReset();
    vi.mocked(strategyService.runBacktest).mockReset();
    useAuthStore.setState({ isAuthenticated: true, connectModalOpen: false });
  });

  it('disables the submit button when the strategy is not compiled', () => {
    renderForm({ artifactReady: false });
    expect(screen.getByText('Compile the strategy before running a backtest.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Run backtest' })).toBeDisabled();
  });

  it('validates required fields and UUIDs before calling the API', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Run backtest' }));
    expect((await screen.findAllByText('This field is required')).length).toBeGreaterThan(0);
    expect(strategyService.runBacktest).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Venue ID'), { target: { value: 'bad' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run backtest' }));
    expect(await screen.findByText('Enter a valid UUID')).toBeInTheDocument();
  });

  it('rejects a range where the end is before the start', async () => {
    renderForm();
    fillValid();
    fireEvent.change(screen.getByLabelText('From (UTC)'), {
      target: { value: '2026-12-08T00:00' },
    });
    fireEvent.change(screen.getByLabelText('To (UTC)'), { target: { value: '2026-12-01T00:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run backtest' }));
    expect(await screen.findByText('End must be after start')).toBeInTheDocument();
    expect(strategyService.runBacktest).not.toHaveBeenCalled();
  });

  it('submits the backtest request and forwards the result', async () => {
    vi.mocked(strategyService.runBacktest).mockResolvedValue(sampleBacktestResult);
    const { onSuccess } = renderForm();
    fillValid();
    fireEvent.change(screen.getByLabelText('Initial equity'), { target: { value: '10000' } });
    fireEvent.change(screen.getByLabelText('Slippage override (bps)'), {
      target: { value: '2.5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run backtest' }));

    await waitFor(() =>
      expect(strategyService.runBacktest).toHaveBeenCalledWith(SB_STRATEGY_ID, {
        venue_id: SB_VENUE_ID,
        instrument_id: SB_INSTRUMENT_ID,
        symbol: 'BTCUSDT',
        timeframe: '1h',
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-12-08T00:00:00.000Z',
        initial_equity: 10000,
        fee_model: 'venue',
        slippage_model: 'bps',
        slippage_bps: 2.5,
      }),
    );
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(sampleBacktestResult));
  });

  it('omits slippage_bps when left empty', async () => {
    vi.mocked(strategyService.runBacktest).mockResolvedValue(sampleBacktestResult);
    renderForm();
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Run backtest' }));
    await waitFor(() => expect(strategyService.runBacktest).toHaveBeenCalled());
    const body = vi.mocked(strategyService.runBacktest).mock.calls[0][1];
    expect(body).not.toHaveProperty('slippage_bps');
  });

  it('shows the mapped API error and backend detail', async () => {
    vi.mocked(strategyService.runBacktest).mockRejectedValue(
      new ApiError(422, 'BOT-004', 'no OHLCV data for symbol BTCUSDT timeframe 1h'),
    );
    renderForm();
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Run backtest' }));
    expect(await screen.findByText('No OHLCV data for the requested range')).toBeInTheDocument();
    expect(screen.getByText('no OHLCV data for symbol BTCUSDT timeframe 1h')).toBeInTheDocument();
  });
});
