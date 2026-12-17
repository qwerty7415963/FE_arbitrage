'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatDecimal,
  formatInteger,
  formatPercent,
  formatSignedUsd,
  formatUsd,
} from '@/lib/trader-format';
import type { GroupStats } from '@/types/trader';

const NULL_DISPLAY = '—';

export interface GroupDetailSidebarProps {
  stats: GroupStats | null;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
}

function toneOf(value: number | null | undefined): string | undefined {
  if (value === null || value === undefined || value === 0) return undefined;
  return value > 0 ? 'text-financial-positive' : 'text-destructive';
}

/** Horizontal metrics + data-quality strip embedded in the overview ledger. */
export function GroupDetailSidebar({ stats, isLoading, error, onRetry }: GroupDetailSidebarProps) {
  const t = useTranslations('groups');

  if (isLoading && !stats) {
    return (
      <div
        className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 xl:grid-cols-6"
        aria-busy="true"
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="bg-destructive/10 text-destructive flex items-center justify-between gap-2 rounded-md p-3 text-sm">
        <span>{t('unknownError')}</span>
        {onRetry && (
          <Button variant="link" size="sm" onClick={onRetry}>
            {t('retry')}
          </Button>
        )}
      </div>
    );
  }

  const rows =
    stats == null
      ? []
      : [
          {
            label: t('funding'),
            value: formatSignedUsd(stats.funding),
            tone: toneOf(stats.funding),
          },
          { label: t('volume'), value: formatUsd(stats.volume) ?? NULL_DISPLAY },
          {
            label: t('profitFactor'),
            value:
              stats.profit_factor != null
                ? (formatDecimal(stats.profit_factor) ?? NULL_DISPLAY)
                : stats.loss_count === 0
                  ? t('profitFactorNoLoss')
                  : t('profitFactorNa'),
          },
          {
            label: t('maxDrawdown'),
            value: formatPercent(stats.max_drawdown_pct) ?? NULL_DISPLAY,
          },
          { label: t('tradeCount'), value: formatInteger(stats.trade_count) ?? NULL_DISPLAY },
          {
            label: t('openPositions'),
            value: formatInteger(stats.open_positions) ?? NULL_DISPLAY,
          },
        ];

  const metaItems = stats
    ? [
        `${t('status')}: ${stats.data_status}`,
        `${t('membersTotal')}: ${stats.members_with_data}/${stats.members_total}`,
        `${t('missingWallets')}: ${stats.missing_wallets}`,
        `${t('roiCoverage')}: ${stats.roi_coverage?.with_data ?? stats.members_with_data}/${
          stats.roi_coverage?.total ?? stats.members_total
        }`,
        `${t('window')}: ${stats.window_days ?? NULL_DISPLAY} ${t('days')}`,
        `${t('asOf')}: ${stats.as_of ?? NULL_DISPLAY}`,
        ...(stats.partial ? [t('partialData')] : []),
      ]
    : [];

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 xl:grid-cols-6">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-muted-foreground text-xs font-medium">{row.label}</dt>
            <dd className={cn('text-sm font-semibold tabular-nums', row.tone)}>{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="border-border-subtle text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 text-[11px]">
        <span className="text-muted-foreground text-xs font-medium">{t('dataQuality')}</span>
        {stats ? (
          metaItems.map((item) => (
            <span key={item} className="tabular-nums">
              {item}
            </span>
          ))
        ) : (
          <span>{t('noMembers')}</span>
        )}
      </div>
    </div>
  );
}

export default GroupDetailSidebar;
