import { apiClient } from '@/infrastructure/api-client';
import type { ApiResponse } from '@/types/api';
import type { SearchSuggestData, SearchSuggestResponse } from '@/types/search';

const SEARCH_BASE = '/api/v1/search/suggest';
export const SEARCH_DEFAULT_LIMIT = 5;

export interface SearchSuggestOptions {
  limit?: number;
  signal?: AbortSignal;
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return SEARCH_DEFAULT_LIMIT;
  return Math.min(10, Math.max(1, Math.trunc(limit)));
}

export async function searchSuggest(
  query: string,
  options: SearchSuggestOptions = {},
): Promise<SearchSuggestData> {
  const params = new URLSearchParams();
  params.set('q', query);
  params.set('limit', String(clampLimit(options.limit)));

  const res = await apiClient<ApiResponse<SearchSuggestResponse['data']>>(
    `${SEARCH_BASE}?${params.toString()}`,
    { auth: false, signal: options.signal },
  );

  return {
    query: res.data?.query ?? query,
    wallets: res.data?.wallets ?? [],
    markets: res.data?.markets ?? [],
  };
}
