import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { ClosePositionDialog } from '@/app/[locale]/(protected)/copy-trade/_components/close-position-dialog';
import enMessages from '@/messages/en.json';
import type { PaperPosition } from '@/types/copy-trade';

const position: PaperPosition = {
  id: 'pos-1',
  coin: 'BTC',
  side: 'LONG',
  size: 0.1,
  entry_price: 60000,
  leverage: 5,
  margin: 1200,
  notional: 6000,
  liquidation_price: null,
  unrealized_pnl: -1200,
  realized_pnl: 0,
  status: 'OPEN',
  opened_at: '2026-12-13T03:00:00Z',
  closed_at: null,
};

function renderDialog(onConfirm: (size?: number) => void) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <ClosePositionDialog
        position={position}
        isPending={false}
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    </NextIntlClientProvider>,
  );
}

describe('ClosePositionDialog', () => {
  it('defaults to a full close', () => {
    const onConfirm = vi.fn();
    renderDialog(onConfirm);
    expect(screen.getByLabelText('Size')).toHaveValue(0.1);
    fireEvent.click(screen.getByRole('button', { name: 'Close position' }));
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it('closes partially with the entered size', () => {
    const onConfirm = vi.fn();
    renderDialog(onConfirm);
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '0.05' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close position' }));
    expect(onConfirm).toHaveBeenCalledWith(0.05);
  });

  it('rejects a size above the position size', () => {
    const onConfirm = vi.fn();
    renderDialog(onConfirm);
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close position' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/greater than 0/);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
