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
    <div className="flex min-w-0 flex-col gap-3 border-b pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2">
      <div
        className="flex w-full flex-wrap items-center gap-2 sm:w-auto"
        role="group"
        aria-label={t('period')}
      >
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

      <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 min-[360px]:grid-cols-3 sm:flex sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2">
        {items.map((item) => (
          <div key={item.key} className="min-w-0">
            <dt className="text-label text-xs font-medium">{item.label}</dt>
            <dd className="text-base leading-snug font-semibold [overflow-wrap:anywhere] tabular-nums sm:text-lg">
              {item.value ?? NULL_GLYPH}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
