'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/infrastructure/api-client';
import { mapErrorCode } from '@/lib/error-mapping';
import { useAuthStore } from '@/lib/stores/auth';
import {
  createCopyAccount,
  approveCopySignal,
  closeCopyPosition,
  createCopyConfig,
  deleteCopyConfig,
  executeCopySignal,
  getCopyAccountHistory,
  getCopyAccountRisk,
  getCopyAccount,
  listCopyAccounts,
  listCopyConfigSignals,
  listCopyConfigs,
  listCopyFills,
  listCopyPositions,
  listCopySignals,
  rejectCopySignal,
  resetCopyAccount,
  updateCopyAccount,
  updateCopyAccountRisk,
  updateCopyConfig,
} from '@/services/copyTrade';
import type {
  CopySignalListParams,
  CreateCopyConfigInput,
  ResetCopyAccountInput,
  UpdateAccountRiskInput,
  CreatePaperAccountInput,
  UpdateCopyConfigInput,
  UpdatePaperAccountInput,
} from '@/types/copy-trade';

const FILLS_PAGE_SIZE = 20;

export const COPY_KEYS = {
  accounts: ['copy-accounts'] as const,
  account: (id: string) => ['copy-account', id] as const,
  history: (id: string) => ['copy-history', id] as const,
  risk: (id: string) => ['copy-risk', id] as const,
  positions: (id: string) => ['copy-positions', id] as const,
  fills: (id: string) => ['copy-fills', id] as const,
  configs: ['copy-configs'] as const,
  signals: (params: CopySignalListParams) => ['copy-signals', params] as const,
  configSignals: (id: string, params: CopySignalListParams) =>
    ['copy-config-signals', id, params] as const,
};

function useCopyErrorText() {
  const te = useTranslations();
  return (err: unknown) => {
    if (!(err instanceof ApiError)) return te('errors.unknown');
    const fallback = err.message || te('errors.unknown');
    const key = mapErrorCode(err.code);
    return key && key !== 'errors.unknown' ? te(key) : fallback;
  };
}

export function useCopyAccounts(options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.accounts,
    queryFn: () => listCopyAccounts({ page: 1, page_size: 100 }),
    enabled: isAuthenticated && options.enabled !== false,
    staleTime: 20_000,
    refetchInterval: 30_000,
  });
}

export function useCopyAccount(id: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.account(id),
    queryFn: () => getCopyAccount(id),
    enabled: isAuthenticated && options.enabled !== false && Boolean(id),
    staleTime: 10_000,
    refetchInterval: 20_000,
  });
}

export function useCopyPositions(id: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.positions(id),
    queryFn: () => listCopyPositions(id),
    enabled: isAuthenticated && options.enabled !== false && Boolean(id),
    staleTime: 10_000,
    refetchInterval: 20_000,
  });
}

export function useCopyFills(id: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useInfiniteQuery({
    queryKey: COPY_KEYS.fills(id),
    queryFn: ({ pageParam }) => listCopyFills(id, { page: pageParam, page_size: FILLS_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length >= FILLS_PAGE_SIZE ? allPages.length + 1 : undefined,
    enabled: isAuthenticated && options.enabled !== false && Boolean(id),
    staleTime: 10_000,
  });
}

export function useCopyHistory(id: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.history(id),
    queryFn: () => getCopyAccountHistory(id),
    enabled: isAuthenticated && options.enabled !== false && Boolean(id),
    staleTime: 20_000,
  });
}

export function useCopyRisk(id: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.risk(id),
    queryFn: () => getCopyAccountRisk(id),
    enabled: isAuthenticated && options.enabled !== false && Boolean(id),
    staleTime: 10_000,
  });
}

export function useUpdateCopyRisk() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateAccountRiskInput }) =>
      updateCopyAccountRisk(id, patch),
    onSuccess: (_risk, { id }) => {
      qc.invalidateQueries({ queryKey: COPY_KEYS.risk(id) });
      qc.invalidateQueries({ queryKey: COPY_KEYS.account(id) });
      qc.invalidateQueries({ queryKey: COPY_KEYS.accounts });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useCopyConfigs(options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.configs,
    queryFn: listCopyConfigs,
    enabled: isAuthenticated && options.enabled !== false,
    staleTime: 20_000,
    refetchInterval: 30_000,
  });
}

export function useCopySignals(params: CopySignalListParams, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.signals(params),
    queryFn: () => listCopySignals(params),
    enabled: isAuthenticated && options.enabled !== false,
    staleTime: 5_000,
    refetchInterval: 15_000,
  });
}

export function useCopyConfigSignals(
  id: string,
  params: CopySignalListParams,
  options: { enabled?: boolean } = {},
) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: COPY_KEYS.configSignals(id, params),
    queryFn: () => listCopyConfigSignals(id, params),
    enabled: isAuthenticated && options.enabled !== false && Boolean(id),
    staleTime: 5_000,
  });
}

export function useCreateCopyAccount() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: (input: CreatePaperAccountInput) => createCopyAccount(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: COPY_KEYS.accounts });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useUpdateCopyAccount() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdatePaperAccountInput }) =>
      updateCopyAccount(id, patch),
    onSuccess: (_account, { id }) => {
      qc.invalidateQueries({ queryKey: COPY_KEYS.accounts });
      qc.invalidateQueries({ queryKey: COPY_KEYS.account(id) });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useResetCopyAccount() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input?: ResetCopyAccountInput }) =>
      resetCopyAccount(id, input),
    onSuccess: (_account, { id }) => {
      qc.invalidateQueries({ queryKey: COPY_KEYS.accounts });
      qc.invalidateQueries({ queryKey: COPY_KEYS.account(id) });
      qc.invalidateQueries({ queryKey: COPY_KEYS.positions(id) });
      qc.invalidateQueries({ queryKey: COPY_KEYS.fills(id) });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

function invalidateConfigs(qc: ReturnType<typeof useQueryClient>, id?: string) {
  qc.invalidateQueries({ queryKey: COPY_KEYS.configs });
  qc.invalidateQueries({ queryKey: COPY_KEYS.accounts });
  if (id) qc.invalidateQueries({ queryKey: ['copy-config-signals', id] });
}

export function useCreateCopyConfig() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: (input: CreateCopyConfigInput) => createCopyConfig(input),
    onSuccess: (config) => invalidateConfigs(qc, config.id),
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useUpdateCopyConfig() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateCopyConfigInput }) =>
      updateCopyConfig(id, patch),
    onSuccess: (config) => invalidateConfigs(qc, config.id),
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useDeleteCopyConfig() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: (id: string) => deleteCopyConfig(id),
    onSuccess: () => invalidateConfigs(qc),
    onError: (err) => toast.showError(errorText(err)),
  });
}

function invalidateSignalCaches(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['copy-signals'] });
  qc.invalidateQueries({ queryKey: ['copy-config-signals'] });
  qc.invalidateQueries({ queryKey: ['copy-accounts'] });
  qc.invalidateQueries({ queryKey: ['copy-account'] });
  qc.invalidateQueries({ queryKey: ['copy-positions'] });
  qc.invalidateQueries({ queryKey: ['copy-fills'] });
  qc.invalidateQueries({ queryKey: ['copy-risk'] });
}

export function useCloseCopyPosition() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: ({
      accountId,
      positionId,
      size,
    }: {
      accountId: string;
      positionId: string;
      size?: number;
    }) => closeCopyPosition(accountId, positionId, size),
    onSuccess: (_position, { accountId }) => {
      qc.invalidateQueries({ queryKey: COPY_KEYS.positions(accountId) });
      qc.invalidateQueries({ queryKey: COPY_KEYS.account(accountId) });
      qc.invalidateQueries({ queryKey: COPY_KEYS.accounts });
      qc.invalidateQueries({ queryKey: COPY_KEYS.fills(accountId) });
      qc.invalidateQueries({ queryKey: COPY_KEYS.history(accountId) });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useExecuteCopySignal() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: (id: string) => executeCopySignal(id),
    onSuccess: () => invalidateSignalCaches(qc),
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useApproveCopySignal() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: (id: string) => approveCopySignal(id),
    onSuccess: () => invalidateSignalCaches(qc),
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useRejectCopySignal() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useCopyErrorText();
  return useMutation({
    mutationFn: (id: string) => rejectCopySignal(id),
    onSuccess: () => invalidateSignalCaches(qc),
    onError: (err) => toast.showError(errorText(err)),
  });
}
