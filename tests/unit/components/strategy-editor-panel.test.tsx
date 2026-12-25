import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrategyEditorPanel } from '@/components/shared/strategy-bot/strategy-editor-panel';
import * as strategyService from '@/services/strategyBot';
import { useAuthStore } from '@/lib/stores/auth';
import enMessages from '@/messages/en.json';
import {
  SB_STRATEGY_ID,
  sampleSource,
  sampleStrategyDetail,
} from '../../fixtures/strategy-bot/sample';

const toast = vi.hoisted(() => ({ showError: vi.fn(), showSuccess: vi.fn() }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }));

vi.mock('@/components/shared/strategy-bot/monaco-source-editor', () => ({
  MonacoSourceEditor: ({
    value,
    onChange,
    ariaLabel,
    id,
  }: {
    value: string;
    onChange: (value: string) => void;
    ariaLabel: string;
    id?: string;
  }) => (
    <textarea
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

vi.mock('@/services/strategyBot', () => ({
  updateStrategy: vi.fn(),
}));

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <StrategyEditorPanel strategy={sampleStrategyDetail} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('StrategyEditorPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toast.showError.mockReset();
    toast.showSuccess.mockReset();
    vi.mocked(strategyService.updateStrategy).mockReset();
    useAuthStore.setState({ isAuthenticated: true, connectModalOpen: false });
  });

  it('renders strategy fields, params and source with save disabled when clean', () => {
    renderPanel();
    expect(screen.getByLabelText('Name')).toHaveValue('SMA cross');
    expect(screen.getByLabelText('Symbol')).toHaveValue('BTCUSDT');
    expect(screen.getByLabelText('AssemblyScript source')).toHaveValue(sampleSource);
    expect(screen.getByLabelText('Name 1')).toHaveValue('qty');
    expect(screen.getByLabelText('Value 1')).toHaveValue('0.1');
    expect(screen.getByRole('button', { name: 'Save strategy' })).toBeDisabled();
  });

  it('shows dirty state when a field changes', () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'SMA cross v2' } });
    expect(screen.getByRole('button', { name: 'Save strategy' })).toBeEnabled();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('blocks saving a blank name', async () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save strategy' }));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(strategyService.updateStrategy).not.toHaveBeenCalled();
  });

  it('blocks duplicate parameter names and invalid numbers', async () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Name 2'), { target: { value: 'qty' } });
    fireEvent.change(screen.getByLabelText('Value 3'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save strategy' }));
    expect(await screen.findByText('Duplicate parameter name')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid number')).toBeInTheDocument();
    expect(strategyService.updateStrategy).not.toHaveBeenCalled();
  });

  it('saves updated fields and added parameters', async () => {
    const updated = {
      ...sampleStrategyDetail,
      name: 'Renamed',
      params: { qty: 0.1, fast: 20, slow: 50, risk: 0.02 },
    };
    vi.mocked(strategyService.updateStrategy).mockResolvedValue(updated);
    renderPanel();

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' Renamed ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add parameter' }));
    fireEvent.change(screen.getByLabelText('Name 4'), { target: { value: 'risk' } });
    fireEvent.change(screen.getByLabelText('Value 4'), { target: { value: '0.02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save strategy' }));

    await waitFor(() =>
      expect(strategyService.updateStrategy).toHaveBeenCalledWith(SB_STRATEGY_ID, {
        name: 'Renamed',
        symbol: 'BTCUSDT',
        source: sampleSource,
        params: { qty: 0.1, fast: 20, slow: 50, risk: 0.02 },
      }),
    );
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Strategy saved'));
    expect(screen.getByLabelText('Name')).toHaveValue('Renamed');
    expect(screen.getByLabelText('Name 4')).toHaveValue('risk');
  });

  it('removes a parameter row', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Remove parameter 1' }));
    expect(screen.queryByLabelText('Name 1')).toHaveValue('fast');
  });
});
