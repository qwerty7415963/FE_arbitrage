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
import {
  formatDateTimeUtc,
  formatDecimal,
  formatPrice,
  formatSignedUsd,
  formatUsd,
  shortAddress,
} from '@/lib/trader-format';
import type { PaperFill } from '@/types/copy-trade';

export function FillsTable({
  fills,
  isLoading,
  error,
  onRetry,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  fills: PaperFill[];
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
}) {
  const t = useTranslations('copyTrade');

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-label={t('fills')}>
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

  if (fills.length === 0) {
    return <div className="text-muted-foreground py-8 text-center text-sm">{t('noFills')}</div>;
  }

  return (
    <div className="flex flex-col gap-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('time')}</TableHead>
            <TableHead>{t('coin')}</TableHead>
            <TableHead>{t('direction')}</TableHead>
            <TableHead>{t('side')}</TableHead>
            <TableHead className="text-right">{t('size')}</TableHead>
            <TableHead className="text-right">{t('price')}</TableHead>
            <TableHead className="text-right">{t('notional')}</TableHead>
            <TableHead className="text-right">{t('fee')}</TableHead>
            <TableHead className="text-right">{t('realizedPnl')}</TableHead>
            <TableHead>{t('source')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fills.map((fill) => {
            const pnlTone =
              fill.realized_pnl > 0
                ? 'text-financial-positive'
                : fill.realized_pnl < 0
                  ? 'text-financial-negative'
                  : undefined;
            return (
              <TableRow key={fill.id}>
                <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                  {formatDateTimeUtc(fill.created_at) ?? '—'}
                </TableCell>
                <TableCell className="font-medium">{fill.coin}</TableCell>
                <TableCell>{fill.dir === 'open' ? t('open') : t('close')}</TableCell>
                <TableCell
                  className={cn(
                    'font-medium',
                    fill.side.toUpperCase() === 'LONG' || fill.side.toUpperCase() === 'BUY'
                      ? 'text-direction-long'
                      : 'text-direction-short',
                  )}
                >
                  {fill.side}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDecimal(fill.size)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPrice(fill.price) ?? '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatUsd(fill.notional) ?? '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatUsd(fill.fee) ?? '—'}
                </TableCell>
                <TableCell className={cn('text-right tabular-nums', pnlTone)}>
                  {formatSignedUsd(fill.realized_pnl)}
                </TableCell>
                <TableCell className="text-muted-foreground font-mono text-xs">
                  {fill.source_wallet
                    ? shortAddress(fill.source_wallet)
                    : fill.kind === 'reset_close'
                      ? t('sourceReset')
                      : t('sourceManual')}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {hasNextPage ? (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={onLoadMore} disabled={isFetchingNextPage}>
            {t('loadMore')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
