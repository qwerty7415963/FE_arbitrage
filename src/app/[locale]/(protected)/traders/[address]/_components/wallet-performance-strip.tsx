'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  formatDecimal,
  formatInteger,
  formatPercent,
  formatSignedPercent,
  formatUsd,
} from '@/lib/trader-format';
import {
  TRADER_PERIODS,
  type PerformanceMetrics,
  type PerformanceSnapshot,
  type PeriodMetrics,
  type TraderPeriod,
} from '@/types/trader';

const NULL_GLYPH = '—';

export interface WalletPerformanceStripProps {
  period: TraderPeriod;
  onPeriodChange: (p: TraderPeriod) => void;
  metrics: PeriodMetrics | PerformanceMetrics | null;
  initialPerformance?: PerformanceSnapshot | null;
}

export function WalletPerformanceStrip({
  period,
  onPeriodChange,
  metrics,
  initialPerformance,
}: WalletPerformanceStripProps) {
  const t = useTranslations('traders');

  const effectiveMetrics = metrics ?? initialPerformance?.metrics ?? null;

  const items = [
    { key: 'roi', label: t('roi'), value: formatSignedPercent(effectiveMetrics?.roi) },
    { key: 'winRate', label: t('winRate'), value: formatPercent(effectiveMetrics?.win_rate) },
    { key: 'volume', label: t('volume'), value: formatUsd(effectiveMetrics?.volume) },
    {
      key: 'tradeCount',
      label: t('tradeCount'),
      value: formatInteger(effectiveMetrics?.trade_count),
    },
    {
      key: 'profitFactor',
      label: t('profitFactor'),
      value:
        effectiveMetrics?.profit_factor != null
          ? formatDecimal(effectiveMetrics.profit_factor)
          : effectiveMetrics &&
              'gross_loss' in effectiveMetrics &&
              (effectiveMetrics as { gross_loss?: number | null }).gross_loss === 0
            ? t('profitFactorNoLoss')
            : formatDecimal(effectiveMetrics?.profit_factor),
    },
    {
      key: 'maxDrawdown',
      label: t('maxDrawdown'),
      value: formatDecimal(effectiveMetrics?.max_drawdown_pct),
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b pb-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('period')}>
        {TRADER_PERIODS.map((p) => (
          <Button
            key={p}
            variant={period === p ? 'default' : 'outline'}
            size="sm"
            aria-pressed={period === p}
            onClick={() => onPeriodChange(p)}
          >
            {p}
          </Button>
        ))}
      </div>

      <dl className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {items.map((item) => (
          <div key={item.key}>
            <dt className="text-label text-xs font-medium">{item.label}</dt>
            <dd className="text-lg leading-snug font-semibold tabular-nums">
              {item.value ?? NULL_GLYPH}
            </dd>
          </div>
        ))}
      </dl>
      {((effectiveMetrics as { pnl_source?: string; roi_source?: string } | null)?.pnl_source ||
        (effectiveMetrics as { pnl_source?: string; roi_source?: string } | null)?.roi_source) && (
        <div className="text-muted-foreground flex flex-wrap gap-3 text-xs">
          {(effectiveMetrics as { pnl_source?: string } | null)?.pnl_source && (
            <span>
              {t('pnlSource')}: {(effectiveMetrics as { pnl_source?: string } | null)?.pnl_source}
            </span>
          )}
          {(effectiveMetrics as { roi_source?: string } | null)?.roi_source && (
            <span>
              {t('roiSource')}: {(effectiveMetrics as { roi_source?: string } | null)?.roi_source}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
