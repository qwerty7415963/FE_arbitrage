'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferencesInput,
} from '@/services/notification-preferences';

const QUERY_KEY = ['notification-preferences'] as const;

export function useNotificationPreferences(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: getNotificationPreferences,
    staleTime: 30_000,
    enabled: options.enabled ?? true,
    retry: false,
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NotificationPreferencesInput) => updateNotificationPreferences(input),
    onSuccess: (data) => {
      // The PATCH response is the authoritative full preferences object; write
      // it straight into the cache. Do not also invalidate — that would fire a
      // redundant GET to the same endpoint on every toggle.
      queryClient.setQueryData(QUERY_KEY, data);
    },
  });
}
