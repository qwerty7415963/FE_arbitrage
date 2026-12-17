'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useTraderPerformance } from '@/hooks/use-trader-performance';
import { type PortfolioMode, type TraderPeriod } from '@/types/trader';
import { PortfolioChart } from './portfolio-chart';

export interface PerformanceSectionProps {
  walletAddress: string;
  venue?: string;
  enabled?: boolean;
  period: TraderPeriod;
  onPeriodChange: (p: TraderPeriod) => void;
  seriesOnly?: boolean;
}

export function PerformanceSection({
  walletAddress,
  venue,
  enabled = true,
  period,
  seriesOnly = true,
}: PerformanceSectionProps) {
  const t = useTranslations('traders');
  const [mode, setMode] = useState<PortfolioMode>('perps');
  const { performance, isLoading, error, refetch } = useTraderPerformance(walletAddress, {
    period,
    mode,
    seriesOnly,
    enabled,
    ...(venue ? { venue } : {}),
  });

  if (isLoading && !performance) {
    return (
      <section aria-label={t('tabPerformance')} className="p-3 sm:p-4">
        <div className="flex flex-col gap-2" role="status" aria-label={t('loading')}>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
      </section>
    );
  }

  if (error && !performance) {
    return (
      <section
        aria-label={t('tabPerformance')}
        className="flex flex-col items-start gap-2 p-3 sm:p-4"
      >
        <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
          {t('unknownError')}
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          {t('retry')}
        </Button>
      </section>
    );
  }

  return (
    <section aria-label={t('tabPerformance')} className="p-3 sm:p-4">
      {enabled && (
        <PortfolioChart
          series={performance?.series}
          mode={performance?.mode ?? mode}
          onModeChange={setMode}
          isLoading={isLoading}
        />
      )}
    </section>
  );
}
