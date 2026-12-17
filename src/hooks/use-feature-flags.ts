'use client';

import { useQuery } from '@tanstack/react-query';
import { getFeatureFlags } from '@/services/features';
import type { FeatureFlags } from '@/types/admin';

export const FEATURE_FLAGS_KEY = ['feature-flags'] as const;

const FALLBACK_FLAGS: FeatureFlags = {
  copy_trade_enabled: false,
  maintenance_mode: false,
  maintenance_message: '',
};

export function useFeatureFlags(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: FEATURE_FLAGS_KEY,
    queryFn: getFeatureFlags,
    enabled: options.enabled !== false,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Fail-open copy-trade gate: until flags load, or if the flags request fails,
 * keep the feature usable instead of hiding it on a transient network error.
 */
export function useCopyTradeFeature() {
  const query = useFeatureFlags();
  const flags = query.data ?? FALLBACK_FLAGS;
  const pending = query.isLoading && query.data === undefined;
  return {
    ...query,
    flags,
    pending,
    copyTradeEnabled: query.isError || pending ? true : flags.copy_trade_enabled,
  };
}
