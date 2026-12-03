'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchSuggest } from '@/services/search';
import type { SearchSuggestData } from '@/types/search';

export const SEARCH_MIN_QUERY_LENGTH = 2;

export interface SearchSuggestOptions {
  limit?: number;
  enabled?: boolean;
}

export interface UseSearchSuggestResult {
  data: SearchSuggestData | undefined;
  wallets: SearchSuggestData['wallets'];
  markets: SearchSuggestData['markets'];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
}

export function useSearchSuggest(
  query: string,
  options: SearchSuggestOptions = {},
): UseSearchSuggestResult {
  const normalized = query.trim();
  const enabled = (options.enabled ?? true) && normalized.length >= SEARCH_MIN_QUERY_LENGTH;

  const result = useQuery({
    queryKey: ['search-suggest', normalized, options.limit ?? 5],
    queryFn: ({ signal }) => searchSuggest(normalized, { limit: options.limit, signal }),
    enabled,
    staleTime: 30_000,
    retry: false,
    placeholderData: keepPreviousData,
  });

  return {
    data: result.data,
    wallets: result.data?.wallets ?? [],
    markets: result.data?.markets ?? [],
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isError: result.isError,
    error: result.error,
    refetch: () => {
      void result.refetch();
    },
  };
}
