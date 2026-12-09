'use client';

import { use } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { useAuthStore } from '@/lib/stores/auth';
import {
  useCopyAccount,
  useCopyConfigs,
  useCopyFills,
  useCopyPositions,
  useCopySignals,
  useDeleteCopyConfig,
  useExecuteCopySignal,
  useUpdateCopyConfig,
} from '@/hooks/use-copy-trade';
import { accountStatusLabelKey } from '@/lib/copy-trade';
import { CopyBadge } from '@/components/shared/copy-trade/copy-badge';
import { EquityRail } from '../_components/equity-rail';
import { PositionsTable } from '../_components/positions-table';
import { FillsTable } from '../_components/fills-table';
import { CopyConfigList } from '../_components/copy-config-list';
import { SignalFeed } from '../_components/signal-feed';
import type { CopyConfig } from '@/types/copy-trade';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-border-subtle flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0">
      <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export default function CopyTradeAccountPage({
  params,
}: {
  params: Promise<{ accountId: string }>;
}) {
  const { accountId } = use(params);
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const toast = useToast();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setConnectModalOpen = useAuthStore((s) => s.setConnectModalOpen);

  const accountQ = useCopyAccount(accountId);
  const positionsQ = useCopyPositions(accountId);
  const fillsQ = useCopyFills(accountId);
  const configsQ = useCopyConfigs();
  const signalsQ = useCopySignals({ account_id: accountId, page: 1, page_size: 50 });
  const executeSignal = useExecuteCopySignal();
  const updateConfig = useUpdateCopyConfig();
  const deleteConfig = useDeleteCopyConfig();

  const account = accountQ.data;
  const gate = useAuthGate({
    isAuthenticated,
    isLoading: accountQ.isLoading && accountQ.data === undefined,
    error: accountQ.error,
  });

  const accountConfigs = (configsQ.data ?? []).filter(
    (config) => config.paper_account_id === accountId,
  );
  const fills = fillsQ.data?.pages.flat() ?? [];

  async function handleExecute(id: string) {
    try {
      const signal = await executeSignal.mutateAsync(id);
      if (signal.status === 'EXECUTED') toast.showSuccess(t('signalExecutedToast'));
      else if (signal.status === 'SKIPPED') toast.showError(t('signalSkippedToast'));
      else if (signal.status === 'FAILED') toast.showError(t('signalFailedToast'));
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  async function handleToggleConfig(config: CopyConfig, enabled: boolean) {
    try {
      await updateConfig.mutateAsync({ id: config.id, patch: { enabled } });
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  async function handleDeleteConfig(config: CopyConfig) {
    try {
      await deleteConfig.mutateAsync(config.id);
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm">
        <Link href="/copy-trade">
          <Button variant="ghost" size="sm">
            <ArrowLeftIcon className="mr-1 size-4" />
            {t('title')}
          </Button>
        </Link>
      </nav>

      {gate === 'unauthenticated' ? (
        <div className="text-muted-foreground py-12 text-center">
          <p>{t('authRequired')}</p>
        </div>
      ) : gate === 'expired' ? (
        <div className="border-warning/30 bg-warning-subtle text-warning rounded-md border p-3 text-sm">
          {tc('sessionExpired')}{' '}
          <Button variant="link" size="sm" onClick={() => setConnectModalOpen(true)}>
            {tc('reconnect')}
          </Button>
        </div>
      ) : gate === 'loading' ? (
        <div className="flex flex-col gap-4" role="status" aria-label={tc('loading')}>
          <Skeleton className="h-8 w-52" />
          <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      ) : gate === 'error' || !account ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm">
          {accountQ.error instanceof ApiError && accountQ.error.status === 404
            ? t('accountNotFound')
            : t('errorTitle')}{' '}
          <Button variant="link" size="sm" onClick={() => accountQ.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{account.name}</h1>
            <CopyBadge
              tone={
                account.status === 'ARCHIVED'
                  ? 'bg-copy-manual/10 text-copy-manual border-copy-manual/30'
                  : 'bg-copy-copied/10 text-copy-copied border-copy-copied/30'
              }
            >
              {t(accountStatusLabelKey(account.status))}
            </CopyBadge>
            {accountQ.isFetching ? (
              <span className="text-muted-foreground text-xs" role="status">
                {t('staleNotice')}
              </span>
            ) : null}
          </header>

          <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            <EquityRail account={account} />

            <div className="flex min-w-0 flex-col gap-5">
              <Section title={t('positions')}>
                <PositionsTable
                  positions={positionsQ.data ?? account.positions ?? []}
                  isLoading={positionsQ.isLoading && positionsQ.data === undefined}
                  error={positionsQ.error}
                  onRetry={() => positionsQ.refetch()}
                />
              </Section>

              <Section title={t('fills')}>
                <FillsTable
                  fills={fills}
                  isLoading={fillsQ.isLoading && fills.length === 0}
                  error={fillsQ.error}
                  onRetry={() => fillsQ.refetch()}
                  hasNextPage={fillsQ.hasNextPage}
                  isFetchingNextPage={fillsQ.isFetchingNextPage}
                  onLoadMore={() => {
                    void fillsQ.fetchNextPage();
                  }}
                />
              </Section>

              <Section title={t('configs')}>
                <CopyConfigList
                  configs={accountConfigs}
                  isLoading={configsQ.isLoading && configsQ.data === undefined}
                  error={configsQ.error}
                  onRetry={() => configsQ.refetch()}
                  onToggleEnabled={handleToggleConfig}
                  onDelete={handleDeleteConfig}
                />
              </Section>

              <Section title={t('activity')}>
                <SignalFeed
                  signals={signalsQ.data ?? []}
                  isLoading={signalsQ.isLoading && signalsQ.data === undefined}
                  error={signalsQ.error}
                  onRetry={() => signalsQ.refetch()}
                  onExecute={handleExecute}
                  executingId={executeSignal.isPending ? executeSignal.variables : null}
                />
              </Section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
