import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { SignalFeed } from '@/app/[locale]/(protected)/copy-trade/_components/signal-feed';
import { sampleSignals } from '../../fixtures/copy-trade/sample';
import enMessages from '@/messages/en.json';

function renderFeed(props: Partial<React.ComponentProps<typeof SignalFeed>> = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <SignalFeed signals={sampleSignals} isLoading={false} onExecute={() => {}} {...props} />
    </NextIntlClientProvider>,
  );
}

describe('SignalFeed', () => {
  it('shows a Copy button only for pending signals', () => {
    renderFeed();
    expect(screen.getAllByRole('button', { name: /Copy signal/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Copy signal ETH' })).toBeEnabled();
  });

  it('calls onExecute with the pending signal id', () => {
    const onExecute = vi.fn();
    renderFeed({ onExecute });
    fireEvent.click(screen.getByRole('button', { name: 'Copy signal ETH' }));
    expect(onExecute).toHaveBeenCalledWith('sig-2');
  });

  it('renders skipped and failed outcomes first-class with reasons', () => {
    renderFeed();
    expect(screen.getByText('Skipped')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('Insufficient margin')).toBeInTheDocument();
    expect(screen.getByText('Liquidated')).toBeInTheDocument();
    expect(screen.getByText('Executed')).toBeInTheDocument();
  });

  it('disables the Copy button while executing', () => {
    renderFeed({ executingId: 'sig-2' });
    expect(screen.getByRole('button', { name: 'Copy signal ETH' })).toBeDisabled();
    expect(screen.getByText('Copying…')).toBeInTheDocument();
  });

  it('shows the empty state when there are no signals', () => {
    renderFeed({ signals: [] });
    expect(screen.getByText('No copy signals yet')).toBeInTheDocument();
  });
});
