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
import { formatNumber, formatRelativeTime, formatUsd } from '@/lib/trader-format';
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
      <section aria-label={t('tabBalances')} className="flex flex-col gap-2">
        <div className="flex flex-col gap-2" role="status" aria-label={t('loading')}>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
      </section>
    );
  }

  if (error && !balances) {
    return (
      <section aria-label={t('tabBalances')} className="flex flex-col items-start gap-2">
        <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
          {t('unknownError')}
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          {t('retry')}
        </Button>
      </section>
    );
  }

  const perp = balances?.perp ?? null;
  const spot = balances?.spot ?? null;
  // Live detail (contract v1.2): ready|error only, never syncing/stale.
  const status = balances?.data_status ?? 'ready';
  const asOf = perp?.as_of ?? spot?.as_of ?? null;

  if (!perp && (spot?.balances.length ?? 0) === 0) {
    return (
      <section aria-label={t('tabBalances')} className="flex flex-col gap-2">
        <p className="text-muted-foreground text-sm">{t('noBalances')}</p>
      </section>
    );
  }

  return (
    <section aria-label={t('tabBalances')} className="flex flex-col gap-4">
      <p className="text-muted-foreground text-xs">
        {t(status === 'error' ? 'statusError' : 'statusReady')}
        {asOf && ` · ${t('asOf', { time: formatRelativeTime(asOf) ?? '' })}`}
      </p>

      {perp && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t('perpTitle')}</h3>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border p-3">
              <dt className="text-muted-foreground text-xs">{t('withdrawable')}</dt>
              <dd className="text-lg font-semibold tabular-nums">{usd(perp.withdrawable)}</dd>
            </div>
            <div className="rounded-lg border p-3">
              <dt className="text-muted-foreground text-xs">{t('crossAccountValue')}</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {usd(perp.cross_account_value)}
              </dd>
            </div>
            <div className="rounded-lg border p-3">
              <dt className="text-muted-foreground text-xs">{t('crossTotalNtl')}</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {usd(perp.cross_total_ntl_pos)}
              </dd>
            </div>
            <div className="rounded-lg border p-3">
              <dt className="text-muted-foreground text-xs">{t('crossTotalMargin')}</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {usd(perp.cross_total_margin_used)}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {spot && spot.balances.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t('spotTitle')}</h3>
          {(spot.total_usd != null || spot.available_usd != null) && (
            <div className="text-muted-foreground flex flex-wrap gap-3 text-xs tabular-nums">
              {spot.total_usd != null && (
                <span>
                  {t('spotTotal')}: {usd(spot.total_usd)}
                </span>
              )}
              {spot.available_usd != null && (
                <span>
                  {t('spotAvailable')}: {usd(spot.available_usd)}
                </span>
              )}
            </div>
          )}
          <div className="overflow-x-auto">
            <Table>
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
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(row.total)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(row.hold)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{usd(row.value_usd)}</TableCell>
                    <TableCell className="text-right tabular-nums">{usd(row.entry_ntl)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </section>
  );
}
