'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDecimal, formatPrice, formatSignedUsd, formatUsd } from '@/lib/trader-format';
import type { PaperPosition } from '@/types/copy-trade';

export function PositionsTable({
  positions,
  isLoading,
  error,
  onRetry,
  onClose,
  pendingPositionId,
}: {
  positions: PaperPosition[];
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  onClose?: (position: PaperPosition) => void;
  pendingPositionId?: string | null;
}) {
  const t = useTranslations('copyTrade');

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-label={t('positions')}>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm">
        {t('errorTitle')}{' '}
        {onRetry ? (
          <Button variant="link" size="sm" onClick={onRetry}>
            {t('retry')}
          </Button>
        ) : null}
      </div>
    );
  }

  if (positions.length === 0) {
    return <div className="text-muted-foreground py-8 text-center text-sm">{t('noPositions')}</div>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('coin')}</TableHead>
          <TableHead>{t('side')}</TableHead>
          <TableHead className="text-right">{t('size')}</TableHead>
          <TableHead className="text-right">{t('entry')}</TableHead>
          <TableHead className="text-right">{t('leverageCol')}</TableHead>
          <TableHead className="text-right">{t('margin')}</TableHead>
          <TableHead className="text-right">{t('notional')}</TableHead>
          <TableHead className="text-right">{t('liquidation')}</TableHead>
          <TableHead className="text-right">{t('unrealizedPnl')}</TableHead>
          {onClose ? <TableHead className="text-right">{t('actions')}</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {positions.map((position) => {
          const pnlTone =
            position.unrealized_pnl > 0
              ? 'text-financial-positive'
              : position.unrealized_pnl < 0
                ? 'text-financial-negative'
                : undefined;
          return (
            <TableRow key={position.id}>
              <TableCell className="font-medium">{position.coin}</TableCell>
              <TableCell
                className={cn(
                  'font-medium',
                  position.side === 'LONG' ? 'text-direction-long' : 'text-direction-short',
                )}
              >
                {position.side}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatDecimal(position.size)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPrice(position.entry_price) ?? '—'}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatDecimal(position.leverage)}×
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatUsd(position.margin) ?? '—'}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatUsd(position.notional) ?? '—'}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPrice(position.liquidation_price) ?? '—'}
              </TableCell>
              <TableCell className={cn('text-right tabular-nums', pnlTone)}>
                {formatSignedUsd(position.unrealized_pnl)}
              </TableCell>
              {onClose ? (
                <TableCell className="text-right">
                  {position.status === 'OPEN' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onClose(position)}
                      disabled={pendingPositionId === position.id}
                    >
                      {pendingPositionId === position.id
                        ? t('closingPosition')
                        : t('closePosition')}
                    </Button>
                  ) : null}
                </TableCell>
              ) : null}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
