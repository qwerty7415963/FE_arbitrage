'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { groupFractionToPercent } from '@/lib/metric-units';
import {
  formatPercent,
  formatSignedPercent,
  formatSignedUsd,
  formatUsd,
} from '@/lib/trader-format';
import type { GroupStats } from '@/types/trader';

const NULL_DISPLAY = '—';

interface KpiItem {
  key: string;
  label: string;
  value: string;
  sub?: string | null;
  tone?: string;
  title?: string;
}

export interface GroupKpiStripProps {
  stats: GroupStats | null;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
}

function toneOf(value: number | null | undefined): string | undefined {
  if (value === null || value === undefined || value === 0) return undefined;
  return value > 0 ? 'text-financial-positive' : 'text-destructive';
}

/** Primary range-scoped KPIs shown above the performance chart. */
export function GroupKpiStrip({ stats, isLoading, error, onRetry }: GroupKpiStripProps) {
  const t = useTranslations('groups');

  if (isLoading && !stats) {
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5" aria-busy="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-24" />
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

  const winRatePct = stats?.win_rate != null ? groupFractionToPercent(stats.win_rate) : null;
  const roiPct = stats?.roi != null ? groupFractionToPercent(stats.roi) : null;
  const winTotal = stats ? stats.win_count + stats.loss_count : 0;

  const items: KpiItem[] = [
    {
      key: 'accountValue',
      label: t('accountValue'),
      value: formatUsd(stats?.account_value) ?? NULL_DISPLAY,
    },
    {
      key: 'unrealizedPnl',
      label: t('unrealizedPnl'),
      value: stats?.unrealized_pnl != null ? formatSignedUsd(stats.unrealized_pnl) : 'N/A',
      tone: toneOf(stats?.unrealized_pnl),
      title: stats?.unrealized_pnl == null ? t('upnlNaTooltip') : undefined,
    },
    {
      key: 'realizedPnl',
      label: t('realizedPnl'),
      value: formatSignedUsd(stats?.realized_pnl),
      tone: toneOf(stats?.realized_pnl),
    },
    {
      key: 'roi',
      label: t('roi'),
      value: formatSignedPercent(roiPct) ?? NULL_DISPLAY,
      tone: toneOf(roiPct),
    },
    {
      key: 'winRate',
      label: t('winRate'),
      value: formatPercent(winRatePct) ?? NULL_DISPLAY,
      sub: winTotal > 0 ? `${stats?.win_count}/${winTotal}` : null,
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
      {items.map((item) => (
        <div key={item.key} className="flex min-w-0 flex-col gap-1" title={item.title}>
          <dt className="text-muted-foreground text-xs font-medium">{item.label}</dt>
          <dd
            className={cn('text-xl leading-none font-semibold tabular-nums sm:text-2xl', item.tone)}
          >
            {item.value}
          </dd>
          {item.sub ? (
            <span className="text-muted-foreground text-[11px] tabular-nums">{item.sub}</span>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

export default GroupKpiStrip;
