'use client';

import { use, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftIcon, Trash2Icon } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { BacktestForm } from '@/components/shared/strategy-bot/backtest-form';
import { CompilePanel } from '@/components/shared/strategy-bot/compile-panel';
import { SessionMonitor } from '@/components/shared/strategy-bot/session-monitor';
import { StartSessionForm } from '@/components/shared/strategy-bot/start-session-form';
import { StrategyEditorPanel } from '@/components/shared/strategy-bot/strategy-editor-panel';
import { StrategyStatusBadge } from '@/components/shared/strategy-bot/status-badges';
import { useAuthGate } from '@/hooks/use-auth-gate';
import {
  useDeleteStrategy,
  useSessionDetail,
  useStopSession,
  useStrategy,
} from '@/hooks/use-strategy-bot';
import { ApiError } from '@/infrastructure/api-client';
import { formatDateTimeUtc } from '@/lib/trader-format';
import { strategyModeLabelKey } from '@/lib/strategy-bot';
import { useAuthStore } from '@/lib/stores/auth';
import type { SessionDetail } from '@/types/strategy-bot';

export default function StrategyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <StrategyDetailContent strategyId={id} />;
}

function StrategyDetailContent({ strategyId }: { strategyId: string }) {
  const t = useTranslations('strategyBot');
  const tc = useTranslations('common');
  const router = useRouter();
  const toast = useToast();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setConnectModalOpen = useAuthStore((s) => s.setConnectModalOpen);
  const strategyQ = useStrategy(strategyId);
  const removeStrategy = useDeleteStrategy();
  const stopSessionMutation = useStopSession();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [session, setSession] = useState<SessionDetail | null>(null);
  const sessionQ = useSessionDetail(session?.id ?? '', { enabled: Boolean(session) });

  const strategy = strategyQ.data;
  const isLoading = strategyQ.isLoading && strategyQ.data === undefined;
  const gate = useAuthGate({ isAuthenticated, isLoading, error: strategyQ.error });
  const activeSession = sessionQ.data ?? session;
  const artifactReady = Boolean(strategy?.artifact);

  async function handleDelete() {
    try {
      await removeStrategy.mutateAsync(strategyId);
      toast.showSuccess(t('deletedToast'));
      router.push('/strategy-bot');
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  async function handleStopSession() {
    if (!activeSession) return;
    try {
      const stopped = await stopSessionMutation.mutateAsync(activeSession.strategy_id);
      setSession(stopped);
      toast.showSuccess(t('sessionStoppedToast'));
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <nav aria-label="breadcrumb">
        <Link
          href="/strategy-bot"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeftIcon className="size-4" />
          {t('backToList')}
        </Link>
      </nav>

      {gate === 'unauthenticated' ? (
        <div className="text-muted-foreground py-12 text-center">
          <p>{t('authRequired')}</p>
          <div className="mt-4 inline-flex">
            <ConnectWalletButton />
          </div>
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
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : gate === 'error' || !strategy ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          {strategyQ.error instanceof ApiError && strategyQ.error.status === 404
            ? t('notFound')
            : t('errorTitle')}{' '}
          <Button variant="link" size="sm" onClick={() => strategyQ.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <>
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{strategy.name}</h1>
                <StrategyStatusBadge status={strategy.status} />
                <span className="text-muted-foreground text-xs">
                  {t(strategyModeLabelKey(strategy.mode))}
                </span>
                {strategyQ.isFetching ? (
                  <span className="text-muted-foreground text-xs" role="status">
                    {t('staleNotice')}
                  </span>
                ) : null}
              </div>
              <p className="text-muted-foreground text-xs">
                {strategy.symbol} · {t('colUpdated')}{' '}
                {formatDateTimeUtc(strategy.updated_at) ?? strategy.updated_at}
              </p>
            </div>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
              disabled={removeStrategy.isPending}
            >
              <Trash2Icon className="mr-1 size-4" />
              {t('deleteStrategy')}
            </Button>
          </header>

          <StrategyEditorPanel strategy={strategy} />

          <CompilePanel strategy={strategy} />

          <section className="border-border-subtle flex flex-col gap-3 border-t pt-4">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">{t('backtestTitle')}</h2>
              <p className="text-muted-foreground mt-0.5 text-xs">{t('backtestHint')}</p>
            </div>
            <BacktestForm
              strategyId={strategy.id}
              defaultSymbol={strategy.symbol}
              artifactReady={artifactReady}
              onSuccess={(result) => {
                router.push(`/strategy-bot/${strategy.id}/backtests/${result.run_id}`);
              }}
            />
          </section>

          <section className="border-border-subtle flex flex-col gap-3 border-t pt-4">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">{t('sessionTitle')}</h2>
              <p className="text-muted-foreground mt-0.5 text-xs">{t('sessionHint')}</p>
            </div>
            <StartSessionForm
              strategyId={strategy.id}
              artifactReady={artifactReady}
              onStarted={setSession}
            />
            {activeSession ? (
              <div className="bg-surface border-border-subtle mt-2 rounded-xl border p-4">
                <SessionMonitor
                  session={activeSession}
                  updating={sessionQ.isFetching}
                  onStop={() => void handleStopSession()}
                  stopping={stopSessionMutation.isPending}
                  showMonitorLink
                />
              </div>
            ) : null}
          </section>

          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title={t('deleteTitle')}
            description={t('deleteDescription')}
            confirmLabel={t('deleteConfirm')}
            cancelLabel={tc('cancel')}
            destructive
            onConfirm={() => void handleDelete()}
          />
        </>
      )}
    </div>
  );
}
