import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreateAccountDialog } from '@/components/shared/copy-trade/create-account-dialog';
import * as copyService from '@/services/copyTrade';
import { useAuthStore } from '@/lib/stores/auth';
import { sampleAccountSummary } from '../../fixtures/copy-trade/sample';
import enMessages from '@/messages/en.json';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));

vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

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

function renderDialog(props: Partial<React.ComponentProps<typeof CreateAccountDialog>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <CreateAccountDialog open onOpenChange={() => {}} {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('CreateAccountDialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toast.showError.mockReset();
    toast.showSuccess.mockReset();
    useAuthStore.setState({ isAuthenticated: true, connectModalOpen: false });
  });

  it('renders the create-account form', () => {
    renderDialog();
    expect(screen.getByText('New paper account')).toBeInTheDocument();
    expect(screen.getByLabelText('Account name')).toBeInTheDocument();
    expect(screen.getByLabelText('Starting balance')).toBeInTheDocument();
    expect(screen.getByLabelText('Leverage')).toBeInTheDocument();
  });

  it('blocks a blank name without calling the API', async () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText('Account name'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(screen.getByText('Account name is required')).toBeInTheDocument();
    });
    expect(copyService.createCopyAccount).not.toHaveBeenCalled();
  });

  it('blocks a non-positive starting balance', async () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText('Account name'), { target: { value: 'Macro' } });
    fireEvent.change(screen.getByLabelText('Starting balance'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(screen.getByText('Starting balance must be greater than 0')).toBeInTheDocument();
    });
    expect(copyService.createCopyAccount).not.toHaveBeenCalled();
  });

  it('blocks out-of-range leverage', async () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText('Account name'), { target: { value: 'Macro' } });
    fireEvent.change(screen.getByLabelText('Leverage'), { target: { value: '75' } });
    expect(screen.getByLabelText('Leverage')).toHaveValue(75);
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(screen.getByText('Leverage must be between 1 and 50')).toBeInTheDocument();
    });
    expect(copyService.createCopyAccount).not.toHaveBeenCalled();
  });

  it('creates the account and closes on success', async () => {
    const onCreated = vi.fn();
    const onOpenChange = vi.fn();
    vi.mocked(copyService.createCopyAccount).mockResolvedValue(sampleAccountSummary);
    renderDialog({ onCreated, onOpenChange });

    fireEvent.change(screen.getByLabelText('Account name'), { target: { value: 'Macro mirror' } });
    fireEvent.change(screen.getByLabelText('Starting balance'), { target: { value: '10000' } });
    fireEvent.change(screen.getByLabelText('Leverage'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(copyService.createCopyAccount).toHaveBeenCalledWith({
        name: 'Macro mirror',
        starting_balance: 10000,
        leverage: 3,
        hedge_mode: false,
      });
    });
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(sampleAccountSummary));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(toast.showSuccess).toHaveBeenCalled();
  });

  it('opens the connect modal instead of submitting when unauthenticated', async () => {
    useAuthStore.setState({ isAuthenticated: false, connectModalOpen: false });
    renderDialog();
    fireEvent.change(screen.getByLabelText('Account name'), { target: { value: 'Macro' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(useAuthStore.getState().connectModalOpen).toBe(true));
    expect(copyService.createCopyAccount).not.toHaveBeenCalled();
  });
});
