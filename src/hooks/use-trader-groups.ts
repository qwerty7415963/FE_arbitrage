'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/infrastructure/api-client';
import { mapErrorCode } from '@/lib/error-mapping';
import { useAuthStore } from '@/lib/stores/auth';
import {
  addGroupMembers,
  createTraderGroup,
  deleteTraderGroup,
  listTraderGroups,
  updateTraderGroup,
} from '@/services/traders';
import type { MemberInput, TraderGroup } from '@/types/trader';

export const TRADER_GROUPS_KEY = ['trader-groups'] as const;

type GroupPatch = Parameters<typeof updateTraderGroup>[1];

function useGroupErrorText() {
  const te = useTranslations();
  return (err: unknown) => {
    if (!(err instanceof ApiError)) return te('errors.unknown');
    const fallback = err.message || te('errors.unknown');
    const key = mapErrorCode(err.code);
    return key && key !== 'errors.unknown' ? te(key) : fallback;
  };
}

/**
 * Shared cache for the compact group list (id, name, member_count, …).
 * Fetch once per page/session and reuse in every picker; 5-minute staleTime is
 * safe because follows and group mutations invalidate the same key.
 */
export function useTraderGroups({ enabled = true }: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: TRADER_GROUPS_KEY,
    queryFn: listTraderGroups,
    enabled: isAuthenticated && enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateTraderGroup() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useGroupErrorText();
  return useMutation({
    mutationFn: (input: { name: string; description?: string }) => createTraderGroup(input),
    onSuccess: (created) => {
      qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, (prev) =>
        prev ? [created, ...prev.filter((g) => g.id !== created.id)] : prev,
      );
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useUpdateTraderGroup() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useGroupErrorText();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: GroupPatch }) => updateTraderGroup(id, patch),
    onSuccess: (updated) => {
      qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, (prev) =>
        prev ? prev.map((g) => (g.id === updated.id ? { ...g, ...updated } : g)) : prev,
      );
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useDeleteTraderGroup() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useGroupErrorText();
  return useMutation({
    mutationFn: (id: string) => deleteTraderGroup(id),
    onSuccess: (_void, id) => {
      qc.setQueryData<TraderGroup[]>(TRADER_GROUPS_KEY, (prev) =>
        prev ? prev.filter((g) => g.id !== id) : prev,
      );
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useAddGroupMembers() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useGroupErrorText();
  return useMutation({
    mutationFn: ({ groupId, members }: { groupId: string; members: MemberInput[] }) =>
      addGroupMembers(groupId, members),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: TRADER_GROUPS_KEY });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}
