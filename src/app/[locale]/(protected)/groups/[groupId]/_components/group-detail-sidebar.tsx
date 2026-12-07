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
import { SectionPanel } from './section-panel';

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

/** Secondary metrics + data-quality footprint for the overview tab. */
export function GroupDetailSidebar({ stats, isLoading, error, onRetry }: GroupDetailSidebarProps) {
  const t = useTranslations('groups');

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

  return (
    <SectionPanel title={t('groupDetails')} className="h-full" bodyClassName="flex flex-col gap-4">
      {isLoading && !stats ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-20" />
            </div>
          ))}
        </div>
      ) : error && !stats ? (
        <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
          {t('unknownError')}{' '}
          {onRetry && (
            <Button variant="link" size="sm" onClick={onRetry}>
              {t('retry')}
            </Button>
          )}
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-4">
            {rows.map((row) => (
              <div key={row.label} className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-muted-foreground text-xs font-medium">{row.label}</dt>
                <dd className={cn('text-sm font-semibold tabular-nums', row.tone)}>{row.value}</dd>
              </div>
            ))}
          </dl>
          <div className="border-border-subtle text-muted-foreground mt-auto flex flex-col gap-0.5 border-t pt-3 text-[11px]">
            <span className="text-muted-foreground text-xs font-medium">{t('dataQuality')}</span>
            {stats ? (
              <>
                <span>
                  {t('status')}: {stats.data_status}
                </span>
                <span>
                  {t('membersTotal')}: {stats.members_with_data}/{stats.members_total}
                </span>
                <span>
                  {t('missingWallets')}: {stats.missing_wallets}
                </span>
                <span>
                  {t('roiCoverage')}: {stats.roi_coverage?.with_data ?? stats.members_with_data}/
                  {stats.roi_coverage?.total ?? stats.members_total}
                </span>
                <span>
                  {t('window')}: {stats.window_days ?? NULL_DISPLAY} {t('days')}
                </span>
                <span>
                  {t('asOf')}: {stats.as_of ?? NULL_DISPLAY}
                </span>
                {stats.partial ? <span>{t('partialData')}</span> : null}
              </>
            ) : (
              <span>{t('noMembers')}</span>
            )}
          </div>
        </>
      )}
    </SectionPanel>
  );
}

export default GroupDetailSidebar;
