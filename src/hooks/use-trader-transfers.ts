'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchTraderTransfers } from '@/services/traders';
import { shouldRetryTraderQuery, traderRetryDelay } from '@/lib/trader-retry';
import { TRANSFERS_DAYS_DEFAULT, TRANSFERS_LIMIT_DEFAULT, type TransferRow } from '@/types/trader';

export interface TraderTransfersOptions {
  days?: number;
  limit?: number;
  venue?: string;
  enabled?: boolean;
}

export interface UseTraderTransfersResult {
  transfers: TransferRow[];
  isLoading: boolean;
  error: unknown;
  fetchNextPage: () => void;
  refetch: () => void;
  hasMore: boolean;
  isFetchingNextPage: boolean;
}

export function useTraderTransfers(
  walletAddress: string,
  options: TraderTransfersOptions = {},
): UseTraderTransfersResult {
  const wallet = walletAddress.toLowerCase();
  const days = options.days ?? TRANSFERS_DAYS_DEFAULT;
  const limit = options.limit ?? TRANSFERS_LIMIT_DEFAULT;
  const venue = options.venue;
  const enabled = (options.enabled ?? true) && wallet.length > 0;

  const query = useInfiniteQuery({
    queryKey: ['trader-transfers', wallet, days, limit, ...(venue ? [venue] : [])],
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      fetchTraderTransfers(wallet, {
        days,
        limit,
        cursor: pageParam,
        ...(venue ? { venue } : {}),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    enabled,
    // Selective retry on transient failures (429/408/5xx, max 2); otherwise fail fast to error UI with manual retry.
    retry: shouldRetryTraderQuery,
    retryDelay: traderRetryDelay,
    staleTime: 60_000,
    refetchInterval: 120_000,
  });

  const transfers = (query.data?.pages ?? []).flatMap((page) => page?.rows ?? []);

  return {
    transfers,
    isLoading: query.isLoading,
    error: query.error,
    fetchNextPage: () => {
      void query.fetchNextPage();
    },
    refetch: () => {
      void query.refetch();
    },
    hasMore: query.hasNextPage ?? false,
    isFetchingNextPage: query.isFetchingNextPage,
  };
}
