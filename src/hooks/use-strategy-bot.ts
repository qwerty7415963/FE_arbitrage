'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/infrastructure/api-client';
import { mapErrorCode } from '@/lib/error-mapping';
import { useAuthStore } from '@/lib/stores/auth';
import {
  compileStrategy,
  createStrategy,
  deleteStrategy,
  getBacktest,
  getSession,
  getStrategy,
  listStrategies,
  runBacktest,
  startSession,
  stopSession,
  updateStrategy,
} from '@/services/strategyBot';
import type {
  BacktestRequest,
  CreateStrategyInput,
  StartSessionInput,
  UpdateStrategyInput,
} from '@/types/strategy-bot';

export const STRATEGY_BOT_KEYS = {
  strategies: (page: number, pageSize: number) =>
    ['strategy-bot-strategies', page, pageSize] as const,
  strategy: (id: string) => ['strategy-bot-strategy', id] as const,
  backtest: (runId: string) => ['strategy-bot-backtest', runId] as const,
  session: (sessionId: string) => ['strategy-bot-session', sessionId] as const,
};

export function useStrategyBotErrorText() {
  const te = useTranslations();
  return (err: unknown) => {
    if (!(err instanceof ApiError)) return te('errors.unknown');
    const key = mapErrorCode(err.code);
    if (key && key !== 'errors.unknown') return te(key);
    return err.message || te('errors.unknown');
  };
}

export function useStrategies(page = 1, pageSize = 20, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: STRATEGY_BOT_KEYS.strategies(page, pageSize),
    queryFn: () => listStrategies({ page, page_size: pageSize }),
    enabled: isAuthenticated && options.enabled !== false,
    staleTime: 15_000,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export function useStrategy(id: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: STRATEGY_BOT_KEYS.strategy(id),
    queryFn: () => getStrategy(id),
    enabled: isAuthenticated && options.enabled !== false && Boolean(id),
    staleTime: 10_000,
    retry: false,
  });
}

export function useBacktestResult(runId: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: STRATEGY_BOT_KEYS.backtest(runId),
    queryFn: () => getBacktest(runId),
    enabled: isAuthenticated && options.enabled !== false && Boolean(runId),
    staleTime: 30_000,
    retry: false,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'PENDING' || status === 'RUNNING' ? 5000 : false;
    },
  });
}

export function useSessionDetail(sessionId: string, options: { enabled?: boolean } = {}) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: STRATEGY_BOT_KEYS.session(sessionId),
    queryFn: () => getSession(sessionId),
    enabled: isAuthenticated && options.enabled !== false && Boolean(sessionId),
    staleTime: 5_000,
    retry: false,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'STARTING' || status === 'RUNNING' ? 5000 : false;
    },
  });
}

export function useCreateStrategy() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  return useMutation({
    mutationFn: (input: CreateStrategyInput) => createStrategy(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['strategy-bot-strategies'] });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useUpdateStrategy() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateStrategyInput }) =>
      updateStrategy(id, input),
    onSuccess: (detail) => {
      qc.setQueryData(STRATEGY_BOT_KEYS.strategy(detail.id), detail);
      qc.invalidateQueries({ queryKey: ['strategy-bot-strategies'] });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useDeleteStrategy() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  return useMutation({
    mutationFn: (id: string) => deleteStrategy(id),
    onSuccess: (_res, id) => {
      qc.removeQueries({ queryKey: STRATEGY_BOT_KEYS.strategy(id) });
      qc.invalidateQueries({ queryKey: ['strategy-bot-strategies'] });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useCompileStrategy() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  return useMutation({
    mutationFn: (id: string) => compileStrategy(id),
    onSuccess: (_meta, id) => {
      qc.invalidateQueries({ queryKey: STRATEGY_BOT_KEYS.strategy(id) });
      qc.invalidateQueries({ queryKey: ['strategy-bot-strategies'] });
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useRunBacktest() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  return useMutation({
    mutationFn: ({ strategyId, input }: { strategyId: string; input: BacktestRequest }) =>
      runBacktest(strategyId, input),
    onSuccess: (result) => {
      qc.setQueryData(STRATEGY_BOT_KEYS.backtest(result.run_id), result);
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useStartSession() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  return useMutation({
    mutationFn: ({ strategyId, input }: { strategyId: string; input: StartSessionInput }) =>
      startSession(strategyId, input),
    onSuccess: (session) => {
      qc.setQueryData(STRATEGY_BOT_KEYS.session(session.id), session);
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}

export function useStopSession() {
  const qc = useQueryClient();
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  return useMutation({
    mutationFn: (strategyId: string) => stopSession(strategyId),
    onSuccess: (session) => {
      qc.setQueryData(STRATEGY_BOT_KEYS.session(session.id), session);
    },
    onError: (err) => toast.showError(errorText(err)),
  });
}
