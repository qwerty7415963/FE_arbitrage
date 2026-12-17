import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { SignalFeed } from '@/app/[locale]/(protected)/copy-trade/_components/signal-feed';
import { sampleSignals } from '../../fixtures/copy-trade/sample';
import enMessages from '@/messages/en.json';

function renderFeed(props: Partial<React.ComponentProps<typeof SignalFeed>> = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <SignalFeed
        signals={sampleSignals}
        isLoading={false}
        onApprove={() => {}}
        onReject={() => {}}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe('SignalFeed', () => {
  it('shows approve/reject only for pending signals', () => {
    renderFeed();
    expect(screen.getAllByRole('button', { name: /Approve/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Reject/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Approve ETH' })).toBeEnabled();
  });

  it('calls onApprove and onReject with the pending signal id', () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();
    renderFeed({ onApprove, onReject });
    fireEvent.click(screen.getByRole('button', { name: 'Approve ETH' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reject ETH' }));
    expect(onApprove).toHaveBeenCalledWith('sig-2');
    expect(onReject).toHaveBeenCalledWith('sig-2');
  });

  it('renders skipped and failed outcomes first-class with reasons', () => {
    renderFeed();
    expect(screen.getByText('Skipped')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('Insufficient margin')).toBeInTheDocument();
    expect(screen.getByText('Liquidated')).toBeInTheDocument();
    expect(screen.getByText('Executed')).toBeInTheDocument();
  });

  it('disables queue actions while one is pending', () => {
    renderFeed({ pendingId: 'sig-2' });
    expect(screen.getByRole('button', { name: 'Approve ETH' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject ETH' })).toBeDisabled();
  });

  it('marks grouped signals with the component fill count', () => {
    const grouped = {
      ...sampleSignals[1],
      fills: [
        {
          tid: 1,
          coin: 'ETH',
          side: 'SELL',
          size: 1,
          price: 3400,
          created_at: '2026-12-09T02:30:00Z',
        },
        {
          tid: 2,
          coin: 'ETH',
          side: 'SELL',
          size: 0.5,
          price: 3475,
          created_at: '2026-12-09T02:30:01Z',
        },
      ],
    };
    renderFeed({ signals: [grouped] });
    expect(screen.getByText('2 fills')).toBeInTheDocument();
  });

  it('shows the empty state when there are no signals', () => {
    renderFeed({ signals: [] });
    expect(screen.getByText('No copy signals yet')).toBeInTheDocument();
  });
});
