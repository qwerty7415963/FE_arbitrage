import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreateStrategyDialog } from '@/components/shared/strategy-bot/create-strategy-dialog';
import * as strategyService from '@/services/strategyBot';
import { useAuthStore } from '@/lib/stores/auth';
import { DEFAULT_STRATEGY_SOURCE } from '@/lib/strategy-bot';
import enMessages from '@/messages/en.json';
import { sampleStrategyDetailDraft } from '../../fixtures/strategy-bot/sample';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

vi.mock('@/services/strategyBot', () => ({
  createStrategy: vi.fn(),
}));

function renderDialog(props: Partial<React.ComponentProps<typeof CreateStrategyDialog>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <CreateStrategyDialog open onOpenChange={() => {}} {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('CreateStrategyDialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toast.showError.mockReset();
    toast.showSuccess.mockReset();
    vi.mocked(strategyService.createStrategy).mockReset();
    useAuthStore.setState({ isAuthenticated: true, connectModalOpen: false });
  });

  it('renders the create form with the default template source', () => {
    renderDialog();
    expect(screen.getByText('New strategy')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(screen.getByLabelText('Symbol')).toHaveValue('');
    expect(screen.getByLabelText('AssemblyScript source')).toHaveValue(DEFAULT_STRATEGY_SOURCE);
  });

  it('blocks blank name and symbol without calling the API', async () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Create strategy' }));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Symbol is required')).toBeInTheDocument();
    expect(strategyService.createStrategy).not.toHaveBeenCalled();
  });

  it('creates a strategy and reports the created detail', async () => {
    vi.mocked(strategyService.createStrategy).mockResolvedValue(sampleStrategyDetailDraft);
    const onCreated = vi.fn();
    renderDialog({ onCreated });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alpha' } });
    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'BTCUSDT' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create strategy' }));

    await waitFor(() =>
      expect(strategyService.createStrategy).toHaveBeenCalledWith({
        name: 'Alpha',
        symbol: 'BTCUSDT',
        source: DEFAULT_STRATEGY_SOURCE,
      }),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(sampleStrategyDetailDraft));
    expect(toast.showSuccess).toHaveBeenCalledWith('Strategy created');
  });

  it('opens the connect modal when unauthenticated', async () => {
    useAuthStore.setState({ isAuthenticated: false, connectModalOpen: false });
    renderDialog();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alpha' } });
    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'BTCUSDT' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create strategy' }));
    expect(useAuthStore.getState().connectModalOpen).toBe(true);
    expect(strategyService.createStrategy).not.toHaveBeenCalled();
  });
});
