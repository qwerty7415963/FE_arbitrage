'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchTraderOverview, fetchTraderOverviewSeries } from '@/services/traders';
import { shouldRetryTraderQuery, traderRetryDelay } from '@/lib/trader-retry';
import { DEFAULT_VENUE, type TraderOverview, type TraderOverviewSeries } from '@/types/trader';

export interface TraderOverviewParams {
  venue?: string;
  enabled?: boolean;
}

export interface UseTraderOverviewResult {
  data: TraderOverview | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => void;
}

function normalize(params?: TraderOverviewParams | string, enabled = true) {
  if (typeof params === 'string') {
    return { venue: params, enabled };
  }
  return {
    venue: params?.venue ?? DEFAULT_VENUE,
    enabled: params?.enabled ?? enabled,
  };
}

export function useTraderOverview(
  params?: TraderOverviewParams | string,
  enabled = true,
): UseTraderOverviewResult {
  const { venue, enabled: en } = normalize(params, enabled);

  const query = useQuery({
    queryKey: ['trader-overview', venue],
    queryFn: () => fetchTraderOverview({ venue }),
    enabled: en,
    retry: shouldRetryTraderQuery,
    retryDelay: traderRetryDelay,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: () => {
      void query.refetch();
    },
  };
}

export interface UseTraderOverviewSeriesResult {
  data: TraderOverviewSeries | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => void;
}

export function useTraderOverviewSeries(
  params?: TraderOverviewParams | string,
  enabled = true,
): UseTraderOverviewSeriesResult {
  const { venue, enabled: en } = normalize(params, enabled);

  const query = useQuery({
    queryKey: ['trader-overview-series', venue],
    queryFn: () => fetchTraderOverviewSeries({ venue }),
    enabled: en,
    retry: shouldRetryTraderQuery,
    retryDelay: traderRetryDelay,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: () => {
      void query.refetch();
    },
  };
}

// Re-export for convenience
export type { TraderOverview };
export type { TraderOverviewSeries };
