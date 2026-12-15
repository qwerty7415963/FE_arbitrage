import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RiskPanel } from '@/app/[locale]/(protected)/copy-trade/_components/risk-panel';
import * as copyService from '@/services/copyTrade';
import enMessages from '@/messages/en.json';
import type { AccountRisk } from '@/types/copy-trade';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

vi.mock('@/services/copyTrade', () => ({
  getCopyAccountRisk: vi.fn(),
  updateCopyAccountRisk: vi.fn(),
}));

const risk: AccountRisk = {
  enabled: true,
  max_exposure_pct: 200,
  max_coin_notional_pct: 25,
  max_open_positions: 10,
  daily_loss_pct: 5,
  drawdown_pct: 20,
  paused_by: 'manual',
  paused_at: '2026-12-11T10:00:00Z',
  day_start_equity: 1000,
  day_key: '2026-12-11',
  peak_equity: 1200,
};

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <RiskPanel accountId="acct-1" risk={risk} isLoading={false} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('RiskPanel', () => {
  beforeEach(() => {
    vi.mocked(copyService.updateCopyAccountRisk).mockReset();
  });

  it('shows the pause reason and resumes the account', async () => {
    vi.mocked(copyService.updateCopyAccountRisk).mockResolvedValue({ ...risk, paused_by: null });
    renderPanel();
    expect(screen.getByText('Opening paused manually.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await waitFor(() =>
      expect(copyService.updateCopyAccountRisk).toHaveBeenCalledWith('acct-1', {
        paused_by: '',
      }),
    );
  });

  it('saves edited limits', async () => {
    vi.mocked(copyService.updateCopyAccountRisk).mockResolvedValue(risk);
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Configure' }));
    fireEvent.change(screen.getByLabelText(/Exposure/), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(copyService.updateCopyAccountRisk).toHaveBeenCalledWith(
        'acct-1',
        expect.objectContaining({
          enabled: true,
          max_exposure_pct: 150,
          max_coin_notional_pct: 25,
          max_open_positions: 10,
        }),
      ),
    );
  });

  it('rejects limits above the allowed range', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Configure' }));
    fireEvent.change(screen.getByLabelText(/Daily loss/), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/out of range/);
    expect(copyService.updateCopyAccountRisk).not.toHaveBeenCalled();
  });

  it('formats peak equity as USD', () => {
    renderPanel();
    expect(screen.getByText('$1.20K')).toBeInTheDocument();
  });
});
