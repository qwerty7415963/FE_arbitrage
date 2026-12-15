import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CopyConfigDialog } from '@/components/shared/copy-trade/copy-config-dialog';
import * as copyService from '@/services/copyTrade';
import { useAuthStore } from '@/lib/stores/auth';
import { sampleAccountSummary, sampleConfigs } from '../../fixtures/copy-trade/sample';
import type { FollowedWallet } from '@/types/trader';
import enMessages from '@/messages/en.json';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));

vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/services/copyTrade', () => ({
  listCopyAccounts: vi.fn(),
  createCopyAccount: vi.fn(),
  getCopyAccount: vi.fn(),
  updateCopyAccount: vi.fn(),
  resetCopyAccount: vi.fn(),
  listCopyPositions: vi.fn(),
  listCopyFills: vi.fn(),
  listCopyConfigs: vi.fn(),
  createCopyConfig: vi.fn(),
  updateCopyConfig: vi.fn(),
  deleteCopyConfig: vi.fn(),
  listCopyConfigSignals: vi.fn(),
  listCopySignals: vi.fn(),
  executeCopySignal: vi.fn(),
}));

const WALLET = '0x1234567890abcdef1234567890abcdef12345678';

const followedWallet = {
  venue_id: 'venue-1',
  venue: 'hyperliquid',
  wallet_address: WALLET,
  display_name: null,
  alias: null,
  notify_enabled: false,
  followed_at: '2026-01-01T00:00:00Z',
  in_groups: [],
  account_value: null,
  unrealized_pnl: null,
  roi: null,
  volume: null,
  open_positions: 0,
  last_trade_at: null,
} as unknown as FollowedWallet;

function renderDialog(props: Partial<React.ComponentProps<typeof CopyConfigDialog>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <CopyConfigDialog
          open
          onOpenChange={() => {}}
          venue="hyperliquid"
          wallet={WALLET}
          {...props}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('CopyConfigDialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toast.showError.mockReset();
    toast.showSuccess.mockReset();
    useAuthStore.setState({ isAuthenticated: true, connectModalOpen: false });
    vi.mocked(copyService.listCopyAccounts).mockResolvedValue([sampleAccountSummary]);
  });

  it('prompts to create an account when none exist', async () => {
    vi.mocked(copyService.listCopyAccounts).mockResolvedValue([]);
    renderDialog();
    expect(
      await screen.findByText('Create a paper account before configuring copy trade.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save config' })).not.toBeInTheDocument();
  });

  it('creates a config with the form values', async () => {
    vi.mocked(copyService.createCopyConfig).mockResolvedValue(sampleConfigs[0]);
    renderDialog();

    await waitFor(() =>
      expect((screen.getByLabelText('Target account') as HTMLSelectElement).value).toBe('acct-1'),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Manual' }));
    fireEvent.change(screen.getByLabelText('Value'), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save config' }));

    await waitFor(() =>
      expect(copyService.createCopyConfig).toHaveBeenCalledWith({
        paper_account_id: 'acct-1',
        venue: 'hyperliquid',
        wallet_address: WALLET,
        trigger_mode: 'MANUAL',
        sizing_mode: 'FIXED',
        sizing_value: 500,
        max_notional_usd: 0,
        max_notional_per_signal: 0,
        max_notional_per_position: 0,
        leverage_override: null,
        entry_guard: 'strict',
        group_window_ms: 250,
      }),
    );
  });

  it('uses account context copy when opened from an account', async () => {
    renderDialog({
      venue: undefined,
      wallet: undefined,
      fixedAccountId: sampleAccountSummary.id,
      walletOptions: [followedWallet],
    });
    expect(await screen.findByText('Add copy config')).toBeInTheDocument();
    expect(
      screen.getByText('Pick a followed trader and mirror their fills into this paper account.'),
    ).toBeInTheDocument();
  });

  it('shows a unit in the % of equity sizing hint', () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: '% of equity' }));
    expect(screen.getByText('% of equity · %')).toBeInTheDocument();
  });

  it('prefills and updates an existing config', async () => {
    vi.mocked(copyService.updateCopyConfig).mockResolvedValue(sampleConfigs[0]);
    renderDialog({ existingConfig: sampleConfigs[0] });

    expect(screen.getByLabelText('Value')).toHaveValue(10);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save config' })).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Max notional'), { target: { value: '8000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save config' }));

    await waitFor(() =>
      expect(copyService.updateCopyConfig).toHaveBeenCalledWith('cfg-1', {
        paper_account_id: 'acct-1',
        trigger_mode: 'AUTO',
        sizing_mode: 'PCT_EQUITY',
        sizing_value: 10,
        max_notional_usd: 8000,
        max_notional_per_signal: 8000,
        max_notional_per_position: 0,
        leverage_override: null,
        entry_guard: 'strict',
        group_window_ms: 250,
      }),
    );
  });

  it('asks for confirmation before removing an existing config', async () => {
    vi.mocked(copyService.deleteCopyConfig).mockResolvedValue({ removed: true });
    const onOpenChange = vi.fn();
    renderDialog({ existingConfig: sampleConfigs[0], onOpenChange });

    fireEvent.click(screen.getByRole('button', { name: 'Remove config' }));
    expect(copyService.deleteCopyConfig).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/Remove the copy config/);

    fireEvent.click(screen.getByRole('button', { name: 'Remove config' }));

    await waitFor(() => expect(copyService.deleteCopyConfig).toHaveBeenCalledWith('cfg-1'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
