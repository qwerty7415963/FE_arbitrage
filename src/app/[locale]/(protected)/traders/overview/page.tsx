'use client';

import { useTraderOverview, useTraderOverviewSeries } from '@/hooks/use-trader-overview';
import { OverviewTab } from './_components/overview-tab';

export default function TradersOverviewPage() {
  const { data, isLoading, isError, refetch } = useTraderOverview({ venue: 'hyperliquid' });

  const { data: seriesData, isLoading: isSeriesLoading } = useTraderOverviewSeries({
    venue: 'hyperliquid',
    enabled: !isLoading && !!data,
  });

  return (
    <OverviewTab
      venue="hyperliquid"
      data={data}
      isLoading={isLoading}
      isError={isError}
      refetch={refetch}
      seriesData={seriesData}
      seriesLoading={isSeriesLoading}
    />
  );
}
