import { apiClient } from '@/infrastructure/api-client';
import type { ApiResponse } from '@/types/api';
import type { NotificationPreferences } from '@/types/trader';

const BASE = '/api/v1/notification-preferences';

export type NotificationPreferencesInput = Partial<Omit<NotificationPreferences, 'updated_at'>>;

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const res = await apiClient<ApiResponse<NotificationPreferences>>(BASE);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function updateNotificationPreferences(
  input: NotificationPreferencesInput,
): Promise<NotificationPreferences> {
  const res = await apiClient<ApiResponse<NotificationPreferences>>(BASE, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}
