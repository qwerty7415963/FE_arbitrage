'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchTraderPositions } from '@/services/traders';
import { sortPositionsClient } from '@/lib/position-sort';
import {
  INITIAL_ZERO_STREAK,
  decidePositionSnapshot,
  type ZeroStreak,
} from '@/lib/position-snapshot-guard';
import { subscribeWalletLive } from '@/lib/wallet-live';
import { shouldRetryTraderQuery, traderRetryDelay } from '@/lib/trader-retry';
import {
  DEFAULT_POSITION_DIR,
  DEFAULT_POSITION_SORT,
  type PositionSnapshot,
  type PositionSortKey,
  type SortDirection,
} from '@/types/trader';

export interface TraderPositionsOptions {
  sort?: PositionSortKey;
  dir?: SortDirection;
  enabled?: boolean;
}

export interface UseTraderPositionsResult {
  snapshot: PositionSnapshot | null;
  isLoading: boolean;
  error: unknown;
  refetch: () => void;
  live?: string;
  isRefreshing: boolean;
  refreshing: boolean;
  isUpdating: boolean;
  updating: boolean;
  zeroCount: number;
  zeroCounter: number;
}

export function useTraderPositions(
  walletAddress: string,
  options: TraderPositionsOptions = {},
): UseTraderPositionsResult {
  const wallet = walletAddress.toLowerCase();
  const sort = options.sort ?? DEFAULT_POSITION_SORT;
  const dir = options.dir ?? DEFAULT_POSITION_DIR;
  const enabled = (options.enabled ?? true) && wallet.length > 0;
  const queryClient = useQueryClient();
  const [wsLive, setWsLive] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [zeroCount, setZeroCount] = useState(0);

  const zeroStreakRef = useRef<ZeroStreak>(INITIAL_ZERO_STREAK);
  const manualRefetchRef = useRef(false);

  const query = useQuery({
    queryKey: ['trader-positions', wallet, sort, dir],
    queryFn: async () => {
      const incoming = await fetchTraderPositions(wallet, { sort, dir });
      const key = ['trader-positions', wallet, sort, dir];

      if (manualRefetchRef.current) {
        manualRefetchRef.current = false;
        zeroStreakRef.current = INITIAL_ZERO_STREAK;
        setZeroCount(0);
        setIsRefreshing(false);
        return incoming;
      }

      const current = queryClient.getQueryData<PositionSnapshot>(key);
      const decision = decidePositionSnapshot(current, incoming, zeroStreakRef.current);
      zeroStreakRef.current = decision.streak;
      setZeroCount(decision.streak.count);
      setIsRefreshing(decision.refreshing);

      if (decision.ignore) {
        return current ?? incoming;
      }
      return incoming;
    },
    enabled,
    retry: shouldRetryTraderQuery,
    retryDelay: traderRetryDelay,
    staleTime: 30_000,
    placeholderData: (previousData, previousQuery) => {
      const prevKey = previousQuery?.queryKey as unknown[] | undefined;
      const prevWallet = Array.isArray(prevKey) && prevKey.length > 1 ? prevKey[1] : undefined;
      if (prevWallet !== wallet) return undefined;
      return previousData as PositionSnapshot | undefined;
    },
    refetchInterval: (q) => {
      if (q.state.status === 'error') return false;
      return wsLive ? 0 : 60_000;
    },
  });

  useEffect(() => {
    zeroStreakRef.current = INITIAL_ZERO_STREAK;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setZeroCount(0);
    setIsRefreshing(false);
  }, [wallet, sort, dir]);

  useEffect(() => {
    if (!wallet) return;
    const key = ['trader-positions', wallet, sort, dir];

    const applySnapshot = (snapshot: PositionSnapshot) => {
      const current = queryClient.getQueryData<PositionSnapshot>(key);
      const decision = decidePositionSnapshot(current, snapshot, zeroStreakRef.current);
      zeroStreakRef.current = decision.streak;
      setZeroCount(decision.streak.count);
      setIsRefreshing(decision.refreshing);

      if (decision.ignore) return;

      const sorted = sortPositionsClient(snapshot.positions, sort, dir);
      queryClient.setQueryData<PositionSnapshot>(key, {
        ...snapshot,
        positions: sorted,
      });
    };

    const unsub = subscribeWalletLive(wallet, ['positions'], {
      onBootstrap: (channel, data) => {
        if (channel !== 'positions') return;
        applySnapshot(data as PositionSnapshot);
      },
      onPosition: (snapshot) => applySnapshot(snapshot),
      onStatus: (status) => setWsLive(status === 'connected'),
    });
    return unsub;
  }, [wallet, sort, dir, queryClient]);

  return {
    snapshot: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => {
      manualRefetchRef.current = true;
      void query.refetch();
    },
    live: wsLive ? 'connected' : 'disconnected',
    isRefreshing,
    refreshing: isRefreshing,
    isUpdating: isRefreshing,
    updating: isRefreshing,
    zeroCount,
    zeroCounter: zeroCount,
  };
}
