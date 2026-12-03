'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchTraderDetail } from '@/services/traders';
import { shouldRetryTraderQuery, traderRetryDelay } from '@/lib/trader-retry';
import { DEFAULT_TRADER_PERIOD, type TraderDetail, type TraderPeriod } from '@/types/trader';

export interface TraderDetailOptions {
  period?: TraderPeriod;
  venue?: string;
  enabled?: boolean;
  initialData?: TraderDetail;
}

export interface UseTraderDetailResult {
  detail: TraderDetail | null;
  isLoading: boolean;
  error: unknown;
  refetch: () => void;
}

/**
 * Trader overview (detail header + metric cards). Mounted page polls every
 * 30s (`traderDataRefetchInterval`); error stops polling and needs a manual
 * retry via `refetch`. Background tabs pause automatically (react-query
 * default); unmount clears the timer.
 */
export function useTraderDetail(
  walletAddress: string,
  options: TraderDetailOptions = {},
): UseTraderDetailResult {
  const wallet = walletAddress.toLowerCase();
  const period = options.period ?? DEFAULT_TRADER_PERIOD;
  const venue = options.venue;
  const enabled = (options.enabled ?? true) && wallet.length > 0;

  const query = useQuery({
    queryKey: ['trader-detail', wallet, period, ...(venue ? [venue] : [])],
    queryFn: () => fetchTraderDetail(wallet, { period, ...(venue ? { venue } : {}) }),
    enabled,
    initialData: options.initialData,
    // Selective retry on transient failures (429/408/5xx, max 2); otherwise fail fast to error UI with manual retry.
    retry: shouldRetryTraderQuery,
    retryDelay: traderRetryDelay,
    staleTime: 180_000,
  });

  return {
    detail: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
  };
}
