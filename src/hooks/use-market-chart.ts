'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import { getVenues } from '@/services/funding-arbitrage';
import { getMarketKlines, getMarketSymbols } from '@/services/market';
import { isSupportedVenue } from '@/lib/market-data';
import type { MarketPair } from '@/lib/market-search';
import type { MarketTimeframe } from '@/types/market';

export const MARKET_KEYS = {
  venues: () => ['market-venues'] as const,
  symbols: (venue: string) => ['market-symbols', venue] as const,
  klines: (venue: string, symbol: string, timeframe: MarketTimeframe) =>
    ['market-klines', venue, symbol, timeframe] as const,
};

export function useMarketVenues() {
  return useQuery({
    queryKey: MARKET_KEYS.venues(),
    queryFn: getVenues,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useMarketSymbols(venue: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: MARKET_KEYS.symbols(venue),
    queryFn: () => getMarketSymbols(venue),
    enabled: Boolean(venue) && options.enabled !== false,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useMarketPairs(venues: ReadonlyArray<{ code: string; name: string }>) {
  const supported = venues.filter((venue) => isSupportedVenue(venue.code));
  const results = useQueries({
    queries: supported.map((venue) => ({
      queryKey: MARKET_KEYS.symbols(venue.code),
      queryFn: () => getMarketSymbols(venue.code),
      staleTime: 5 * 60_000,
      retry: false,
    })),
  });

  const pairs: MarketPair[] = [];
  supported.forEach((venue, index) => {
    const symbols = results[index]?.data ?? [];
    for (const symbol of symbols) {
      pairs.push({ venueCode: venue.code, venueName: venue.name, symbol });
    }
  });

  const isLoading = results.some((result) => result.isLoading);
  const isFetching = results.some((result) => result.isFetching);
  const failedCount = results.filter((result) => result.isError).length;
  const allFailed = supported.length > 0 && failedCount === supported.length;

  return {
    pairs,
    isLoading,
    isFetching,
    allFailed,
    refetch: () => {
      for (const result of results) {
        if (result.isError) void result.refetch();
      }
    },
  };
}

export function useMarketKlines(
  venue: string,
  symbol: string,
  timeframe: MarketTimeframe,
  options: { enabled?: boolean; limit?: number } = {},
) {
  return useQuery({
    queryKey: [...MARKET_KEYS.klines(venue, symbol, timeframe), options.limit ?? null],
    queryFn: () => getMarketKlines({ venue, symbol, timeframe, limit: options.limit }),
    enabled: Boolean(venue) && Boolean(symbol) && options.enabled !== false,
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
