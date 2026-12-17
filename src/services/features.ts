import { apiClientNoAuth } from '@/infrastructure/api-client';
import type { ApiResponse } from '@/types/api';
import type { FeatureFlags } from '@/types/admin';

export async function getFeatureFlags(): Promise<FeatureFlags> {
  const res = await apiClientNoAuth<ApiResponse<FeatureFlags>>('/api/v1/public/features');
  if (!res.data) throw new Error('No data returned');
  return res.data;
}
