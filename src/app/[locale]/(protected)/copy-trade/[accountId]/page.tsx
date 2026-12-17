'use client';

import { use, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, RotateCcwIcon, ArrowLeftIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { useCopyTradeFeature } from '@/hooks/use-feature-flags';
import { useAuthStore } from '@/lib/stores/auth';
import {
  useApproveCopySignal,
  useCloseCopyPosition,
  useCopyAccount,
  useCopyConfigs,
  useCopyFills,
  useCopyHistory,
  useCopyPositions,
  useCopyRisk,
  useCopySignals,
  useDeleteCopyConfig,
  useRejectCopySignal,
  useUpdateCopyConfig,
} from '@/hooks/use-copy-trade';
import { accountStatusLabelKey, openPositionsOf } from '@/lib/copy-trade';
import { formatDateTimeUtc, formatUsd } from '@/lib/trader-format';
import { CopyBadge } from '@/components/shared/copy-trade/copy-badge';
import { CopyConfigDialog } from '@/components/shared/copy-trade/copy-config-dialog';
import { useFollowedWallets } from '@/hooks/use-follows';
import { DeleteConfigDialog } from '../_components/delete-config-dialog';
import { EditAccountDialog } from '../_components/edit-account-dialog';
import { ResetAccountDialog } from '../_components/reset-account-dialog';
import { ClosePositionDialog } from '../_components/close-position-dialog';
import { EquityRail } from '../_components/equity-rail';
import { PositionsTable } from '../_components/positions-table';
import { FillsTable } from '../_components/fills-table';
import { CopyConfigList } from '../_components/copy-config-list';
import { SignalFeed } from '../_components/signal-feed';
import { RiskPanel } from '../_components/risk-panel';
import type { CopyConfig, PaperPosition } from '@/types/copy-trade';

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border-subtle flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function CopyTradeAccountPage({
  params,
}: {
  params: Promise<{ accountId: string }>;
}) {
  const { copyTradeEnabled, pending } = useCopyTradeFeature();
  if (pending) {
    return (
      <div className="flex flex-col gap-4" role="status">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (!copyTradeEnabled) {
    return <CopyTradeAccountDisabled />;
  }
  return <CopyTradeAccountContent params={params} />;
}

function CopyTradeAccountDisabled() {
  const t = useTranslations('copyTrade');
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{t('featureDisabledTitle')}</h1>
      <p className="text-muted-foreground max-w-md text-sm">{t('featureDisabledHint')}</p>
    </div>
  );
}

function CopyTradeAccountContent({ params }: { params: Promise<{ accountId: string }> }) {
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
  const riskQ = useCopyRisk(accountId);
  const historyQ = useCopyHistory(accountId);
  const approveSignal = useApproveCopySignal();
  const rejectSignal = useRejectCopySignal();
  const closePosition = useCloseCopyPosition();
  const updateConfig = useUpdateCopyConfig();
  const deleteConfig = useDeleteCopyConfig();
  const followedQ = useFollowedWallets({ page: 1, page_size: 100 });
  const [editOpen, setEditOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [addConfigOpen, setAddConfigOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CopyConfig | null>(null);
  const [closeTarget, setCloseTarget] = useState<PaperPosition | null>(null);

  const account = accountQ.data;
  const gate = useAuthGate({
    isAuthenticated,
    isLoading: accountQ.isLoading && accountQ.data === undefined,
    error: accountQ.error,
  });

  const accountConfigs = (configsQ.data ?? []).filter(
    (config) => config.paper_account_id === accountId,
  );
  const configuredTraderKeys = new Set(
    (configsQ.data ?? []).map(
      (config) => `${config.venue.toLowerCase()}:${config.wallet_address.toLowerCase()}`,
    ),
  );
  const availableTraders = (followedQ.data?.items ?? []).filter(
    (wallet) =>
      !configuredTraderKeys.has(
        `${wallet.venue.toLowerCase()}:${wallet.wallet_address.toLowerCase()}`,
      ),
  );
  const fills = fillsQ.data?.pages.flat() ?? [];
  const openPositions = openPositionsOf(positionsQ.data ?? account?.positions ?? []);
  const followsLoaded = followedQ.data !== undefined && !followedQ.isLoading;
  const noAvailableTraders = followsLoaded && availableTraders.length === 0;

  async function handleApprove(id: string) {
    try {
      const signal = await approveSignal.mutateAsync(id);
      if (signal.status === 'EXECUTED') toast.showSuccess(t('signalExecutedToast'));
      else if (signal.status === 'SKIPPED') toast.showError(t('signalSkippedToast'));
      else if (signal.status === 'FAILED') toast.showError(t('signalFailedToast'));
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  async function handleReject(id: string) {
    try {
      await rejectSignal.mutateAsync(id);
      toast.showSuccess(t('signalRejectedToast'));
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  async function confirmClosePosition(size?: number) {
    if (!closeTarget) return;
    try {
      await closePosition.mutateAsync({
        accountId,
        positionId: closeTarget.id,
        ...(size !== undefined ? { size } : {}),
      });
      toast.showSuccess(t('positionClosedToast'));
      setCloseTarget(null);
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

  function handleDeleteConfig(config: CopyConfig) {
    setDeleteTarget(config);
  }

  async function confirmDeleteConfig() {
    if (!deleteTarget) return;
    try {
      await deleteConfig.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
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
            <div className="ml-auto flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <PencilIcon className="mr-1 size-4" />
                {t('editAccount')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setResetOpen(true)}>
                <RotateCcwIcon className="mr-1 size-4" />
                {t('resetAccount')}
              </Button>
            </div>
          </header>

          <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            <EquityRail account={account} />

            <div className="flex min-w-0 flex-col gap-5">
              <RiskPanel
                accountId={accountId}
                risk={riskQ.data ?? account.risk}
                isLoading={riskQ.isLoading && riskQ.data === undefined}
              />

              <Section title={t('history')}>
                {historyQ.isLoading ? (
                  <div className="bg-muted h-12 animate-pulse rounded-md" role="status" />
                ) : (historyQ.data ?? []).length === 0 ? (
                  <p className="text-muted-foreground text-sm">{t('noHistory')}</p>
                ) : (
                  <ul className="divide-border-subtle divide-y text-sm">
                    {(historyQ.data ?? []).map((epoch) => (
                      <li
                        key={epoch.epoch}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {t('epochLabel', { epoch: epoch.epoch })}
                          </span>
                          {epoch.is_current ? (
                            <CopyBadge tone="bg-copy-copied/10 text-copy-copied border-copy-copied/30">
                              {t('currentEpoch')}
                            </CopyBadge>
                          ) : null}
                          <span className="text-muted-foreground text-xs">
                            {epoch.reset_at
                              ? formatDateTimeUtc(epoch.reset_at)
                              : formatDateTimeUtc(epoch.started_at)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs tabular-nums">
                          <span>{t('historyFills', { count: epoch.fills })}</span>
                          <span
                            className={
                              epoch.realized_pnl >= 0
                                ? 'text-financial-positive'
                                : 'text-financial-negative'
                            }
                          >
                            {formatUsd(epoch.realized_pnl) ?? '—'}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section title={t('positions')}>
                <PositionsTable
                  positions={openPositions}
                  isLoading={positionsQ.isLoading && positionsQ.data === undefined}
                  error={positionsQ.error}
                  onRetry={() => positionsQ.refetch()}
                  onClose={setCloseTarget}
                  pendingPositionId={
                    closePosition.isPending ? closePosition.variables?.positionId : null
                  }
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

              <Section
                title={t('configs')}
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAddConfigOpen(true)}
                    disabled={noAvailableTraders}
                    title={noAvailableTraders ? t('noAvailableTraders') : undefined}
                  >
                    <PlusIcon className="mr-1 size-4" />
                    {t('addConfig')}
                  </Button>
                }
              >
                <CopyConfigList
                  configs={accountConfigs}
                  isLoading={configsQ.isLoading && configsQ.data === undefined}
                  error={configsQ.error}
                  onRetry={() => configsQ.refetch()}
                  onToggleEnabled={handleToggleConfig}
                  onDelete={handleDeleteConfig}
                />
                {noAvailableTraders ? (
                  <p className="text-muted-foreground text-xs">{t('noAvailableTraders')}</p>
                ) : null}
              </Section>

              <Section title={t('activity')}>
                <SignalFeed
                  signals={signalsQ.data ?? []}
                  isLoading={signalsQ.isLoading && signalsQ.data === undefined}
                  error={signalsQ.error}
                  onRetry={() => signalsQ.refetch()}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  pendingId={
                    approveSignal.isPending
                      ? approveSignal.variables
                      : rejectSignal.isPending
                        ? rejectSignal.variables
                        : null
                  }
                  rejecting={rejectSignal.isPending}
                />
              </Section>
            </div>
          </div>
        </>
      )}

      <EditAccountDialog account={editOpen ? (account ?? null) : null} onOpenChange={setEditOpen} />
      <ResetAccountDialog
        account={resetOpen ? (account ?? null) : null}
        onOpenChange={setResetOpen}
      />
      <CopyConfigDialog
        open={addConfigOpen}
        onOpenChange={setAddConfigOpen}
        fixedAccountId={accountId}
        walletOptions={availableTraders}
        isLoadingOptions={followedQ.isLoading}
      />
      <ClosePositionDialog
        position={closeTarget}
        isPending={closePosition.isPending}
        onCancel={() => setCloseTarget(null)}
        onConfirm={(size) => {
          void confirmClosePosition(size);
        }}
      />
      <DeleteConfigDialog
        config={deleteTarget}
        isPending={deleteConfig.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          void confirmDeleteConfig();
        }}
      />
    </div>
  );
}
