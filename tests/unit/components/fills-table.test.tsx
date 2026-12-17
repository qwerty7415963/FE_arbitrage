import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { FillsTable } from '@/app/[locale]/(protected)/copy-trade/_components/fills-table';
import enMessages from '@/messages/en.json';
import type { PaperFill } from '@/types/copy-trade';

const manualFill: PaperFill = {
  id: 'fill-manual',
  coin: 'BTC',
  side: 'LONG',
  dir: 'close',
  size: 0.1,
  price: 48004.5,
  notional: 4800.45,
  fee: 2.4,
  realized_pnl: -1204.35,
  source_wallet: null,
  source_tid: null,
  kind: 'trade',
  created_at: '2026-12-13T03:45:52Z',
};

const resetFill: PaperFill = {
  ...manualFill,
  id: 'fill-reset',
  kind: 'reset_close',
  realized_pnl: 0,
};

const copiedFill: PaperFill = {
  ...manualFill,
  id: 'fill-copied',
  source_wallet: '0x1234567890abcdef1234567890abcdef12345678',
  source_tid: 42,
  kind: 'trade',
};

function renderFills(fills: PaperFill[]) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <FillsTable fills={fills} isLoading={false} />
    </NextIntlClientProvider>,
  );
}

describe('FillsTable', () => {
  it('labels manual-close fills without a source wallet', () => {
    renderFills([manualFill]);
    expect(screen.getByText('Manual close')).toBeInTheDocument();
  });

  it('labels reset-close fills without a source wallet', () => {
    renderFills([resetFill]);
    expect(screen.getByText('Reset')).toBeInTheDocument();
  });

  it('shows the short source wallet for copied fills', () => {
    renderFills([copiedFill]);
    expect(screen.getByText('0x1234...5678')).toBeInTheDocument();
    expect(screen.queryByText('Manual close')).not.toBeInTheDocument();
  });
});
