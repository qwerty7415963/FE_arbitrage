'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatNumber, formatUsd } from '@/lib/trader-format';
import { Skeleton } from '@/components/ui/skeleton';
import { AssetIcon } from '@/components/shared/asset-icon';
import { stripDexPrefix } from '@/lib/asset-meta';
import { useTraderBalances } from '@/hooks/use-trader-balances';

export interface BalancesSectionProps {
  walletAddress: string;
  venue?: string;
  enabled?: boolean;
}

function usd(value: number | null | undefined): string {
  return formatUsd(value) ?? '—';
}

export function BalancesSection({ walletAddress, venue, enabled = true }: BalancesSectionProps) {
  const t = useTranslations('traders');
  const { balances, isLoading, error, refetch } = useTraderBalances(walletAddress, {
    enabled,
    ...(venue ? { venue } : {}),
  });

  if (isLoading && !balances) {
    return (
      <section aria-label={t('tabBalances')} className="p-3 sm:p-4">
        <div className="flex flex-col gap-2" role="status" aria-label={t('loading')}>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
      </section>
    );
  }

  if (error && !balances) {
    return (
      <section aria-label={t('tabBalances')} className="flex flex-col items-start gap-2 p-3 sm:p-4">
        <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
          {t('unknownError')}
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          {t('retry')}
        </Button>
      </section>
    );
  }

  const spot = balances?.spot ?? null;

  if (!spot || spot.balances.length === 0) {
    return (
      <section aria-label={t('tabBalances')} className="p-3 sm:p-4">
        <p className="text-muted-foreground text-sm">{t('noBalances')}</p>
      </section>
    );
  }

  return (
    <section aria-label={t('tabBalances')}>
      <Table containerClassName="rounded-none border-0 bg-transparent">
        <TableHeader>
          <TableRow>
            <TableHead>{t('coin')}</TableHead>
            <TableHead className="text-right">{t('colToken')}</TableHead>
            <TableHead className="text-right">{t('colTotal')}</TableHead>
            <TableHead className="text-right">{t('colHold')}</TableHead>
            <TableHead className="text-right">{t('colValueUsd')}</TableHead>
            <TableHead className="text-right">{t('colEntryNtl')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {spot.balances.map((row) => (
            <TableRow key={`${row.coin}-${row.token}`}>
              <TableCell className="font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <AssetIcon symbol={row.coin} size={14} />
                  {stripDexPrefix(row.coin)}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.token ?? '—'}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(row.total)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(row.hold)}</TableCell>
              <TableCell className="text-right tabular-nums">{usd(row.value_usd)}</TableCell>
              <TableCell className="text-right tabular-nums">{usd(row.entry_ntl)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
