'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2Icon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from 'cn';
import { formatDecimal, formatPrice, formatSignedUsd, formatUsd } from '@/lib/trader-format';
import type { PaperPosition } from '@/types/copy-trade';

export function ClosePositionDialog({
  position,
  isPending,
  onCancel,
  onConfirm,
}: {
  position: PaperPosition | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (size?: number) => void;
}) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const [size, setSize] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!position) return;
    // Reset the draft each time a position is selected.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSize(String(position.size));
    setError(null);
  }, [position]);

  const parsed = Number(size);
  const valid =
    position != null && Number.isFinite(parsed) && parsed > 0 && parsed <= position.size + 1e-9;
  const isFull = position != null && Math.abs(parsed - position.size) < 1e-9;
  const pnlTone =
    position != null && position.unrealized_pnl !== 0
      ? position.unrealized_pnl > 0
        ? 'text-financial-positive'
        : 'text-financial-negative'
      : undefined;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!position) return;
    if (!valid) {
      setError(t('closePositionSizeError'));
      return;
    }
    onConfirm(isFull ? undefined : parsed);
  }

  return (
    <Dialog open={Boolean(position)} onOpenChange={(open) => (!open ? onCancel() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('closePositionTitle')}</DialogTitle>
          <DialogDescription>
            {position ? t('closePositionDesc', { coin: position.coin, side: position.side }) : null}
          </DialogDescription>
        </DialogHeader>
        {position ? (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground text-xs">{t('entry')}</dt>
                <dd className="tabular-nums">{formatPrice(position.entry_price) ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t('notional')}</dt>
                <dd className="tabular-nums">{formatUsd(position.notional) ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t('unrealizedPnl')}</dt>
                <dd className={cn('tabular-nums', pnlTone)}>
                  {formatSignedUsd(position.unrealized_pnl)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t('leverageCol')}</dt>
                <dd className="tabular-nums">{formatDecimal(position.leverage) ?? '—'}×</dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2">
              <Label htmlFor="close-position-size">{t('closePositionSize')}</Label>
              <Input
                id="close-position-size"
                type="number"
                inputMode="decimal"
                min="0"
                max={position.size}
                step="any"
                value={size}
                onChange={(event) => {
                  setSize(event.target.value);
                  setError(null);
                }}
              />
              <span className="text-muted-foreground text-[11px]">
                {t('closePositionSizeHint', {
                  size: formatDecimal(position.size) ?? String(position.size),
                })}
              </span>
            </div>

            {error ? (
              <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
                {error}
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
                {tc('cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2Icon className="mr-2 size-4 animate-spin" /> : null}
                {t('closePositionCta')}
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
