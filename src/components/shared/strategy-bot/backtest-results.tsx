'use client';

import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/shared/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatDateTimeUtc,
  formatNumber,
  formatPrice,
  formatSignedUsd,
  formatUsd,
} from '@/lib/trader-format';
import { sideLabelKey } from '@/lib/strategy-bot';
import { BacktestStatusBadge } from './status-badges';
import { BacktestMetricsSummary } from './backtest-metrics';
import { EquityChart } from './equity-chart';
import type { BacktestResult } from '@/types/strategy-bot';

export function BacktestResults({ result }: { result: BacktestResult }) {
  const t = useTranslations('strategyBot');
  const isPending = result.status === 'PENDING' || result.status === 'RUNNING';
  const isFailed = result.status === 'FAILED';

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('resultsTitle')}</h1>
        <BacktestStatusBadge status={result.status} />
        <span className="text-muted-foreground font-mono text-xs">{result.run_id}</span>
      </header>

      {isPending ? (
        <div
          className="border-info/30 bg-info-subtle text-info rounded-md border p-3 text-sm"
          role="status"
        >
          {t('runPendingHint')}
        </div>
      ) : null}

      {isFailed ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          {t('runFailedHint')}
        </div>
      ) : null}

      {isPending ? (
        <div className="flex flex-col gap-3" role="status">
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-56 w-full rounded-lg" />
        </div>
      ) : null}

      {!isPending && !isFailed ? (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-tight">{t('metricsTitle')}</h2>
            <BacktestMetricsSummary metrics={result.metrics} />
          </section>

          <section className="bg-surface border-border-subtle flex flex-col gap-3 rounded-xl border p-4">
            <h2 className="text-sm font-semibold tracking-tight">{t('equityTitle')}</h2>
            <EquityChart points={result.equity} />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-tight">{t('tradesTitle')}</h2>
            {result.trades.length === 0 ? (
              <div className="text-muted-foreground rounded-xl border border-dashed py-10 text-center text-sm">
                {t('tradesEmpty')}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">{t('colSeq')}</TableHead>
                    <TableHead>{t('colTime')}</TableHead>
                    <TableHead>{t('colSymbol')}</TableHead>
                    <TableHead>{t('colSide')}</TableHead>
                    <TableHead className="text-right">{t('colQty')}</TableHead>
                    <TableHead className="text-right">{t('colPrice')}</TableHead>
                    <TableHead className="text-right">{t('colFee')}</TableHead>
                    <TableHead className="text-right">{t('colPnl')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.trades.map((trade) => {
                    const sideKey = sideLabelKey(trade.side);
                    const side = sideKey ? t(sideKey) : trade.side;
                    const buy = (trade.side ?? '').toLowerCase() === 'buy';
                    return (
                      <TableRow key={`${trade.seq}-${trade.ts}`}>
                        <TableCell className="text-right tabular-nums">{trade.seq}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {formatDateTimeUtc(trade.ts) ?? trade.ts}
                        </TableCell>
                        <TableCell className="font-medium">{trade.symbol}</TableCell>
                        <TableCell>
                          <StatusBadge severity={buy ? 'success' : 'danger'}>{side}</StatusBadge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatNumber(trade.qty, 6)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPrice(trade.price) ?? '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatUsd(trade.fee) ?? '—'}
                        </TableCell>
                        <TableCell
                          className={
                            trade.pnl > 0
                              ? 'text-financial-positive text-right tabular-nums'
                              : trade.pnl < 0
                                ? 'text-financial-negative text-right tabular-nums'
                                : 'text-right tabular-nums'
                          }
                        >
                          {formatSignedUsd(trade.pnl)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
