'use client';

import { useTranslations } from 'next-intl';
import {
  formatMaxDrawdown,
  formatMetricRatio,
  formatTotalReturn,
  formatTradeCount,
  formatWinRate,
} from '@/lib/strategy-bot';
import type { BacktestMetrics } from '@/types/strategy-bot';

export function BacktestMetricsSummary({ metrics }: { metrics: BacktestMetrics }) {
  const t = useTranslations('strategyBot');
  const items = [
    { key: 'metricTotalReturn', value: formatTotalReturn(metrics.total_return) },
    { key: 'metricWinRate', value: formatWinRate(metrics.win_rate) },
    { key: 'metricProfitFactor', value: formatMetricRatio(metrics.profit_factor) },
    { key: 'metricMaxDrawdown', value: formatMaxDrawdown(metrics.max_drawdown) },
    { key: 'metricSharpe', value: formatMetricRatio(metrics.sharpe) },
    { key: 'metricTradeCount', value: formatTradeCount(metrics.trade_count) },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((item) => (
        <div
          key={item.key}
          className="bg-surface border-border-subtle flex flex-col gap-1 rounded-lg border p-3"
        >
          <dt className="text-muted-foreground text-[11px] font-medium">{t(item.key)}</dt>
          <dd className="text-base font-semibold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
