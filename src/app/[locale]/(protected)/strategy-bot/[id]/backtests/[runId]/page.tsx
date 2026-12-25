'use client';

import { use } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { BacktestResults } from '@/components/shared/strategy-bot/backtest-results';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { useBacktestResult } from '@/hooks/use-strategy-bot';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthStore } from '@/lib/stores/auth';

export default function BacktestResultPage({
  params,
}: {
  params: Promise<{ id: string; runId: string }>;
}) {
  const { id, runId } = use(params);
  return <BacktestResultContent strategyId={id} runId={runId} />;
}

function BacktestResultContent({ strategyId, runId }: { strategyId: string; runId: string }) {
  const t = useTranslations('strategyBot');
  const tc = useTranslations('common');
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setConnectModalOpen = useAuthStore((s) => s.setConnectModalOpen);
  const resultQ = useBacktestResult(runId);
  const isLoading = resultQ.isLoading && resultQ.data === undefined;
  const gate = useAuthGate({ isAuthenticated, isLoading, error: resultQ.error });

  return (
    <div className="flex flex-1 flex-col gap-4">
      <nav aria-label="breadcrumb">
        <Link
          href={`/strategy-bot/${strategyId}`}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeftIcon className="size-4" />
          {t('backToStrategy')}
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
        <div className="flex flex-col gap-4" role="status" aria-label={t('resultsLoading')}>
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : gate === 'error' || !resultQ.data ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          {resultQ.error instanceof ApiError && resultQ.error.status === 404
            ? t('resultsNotFound')
            : t('resultsErrorTitle')}{' '}
          <Button variant="link" size="sm" onClick={() => resultQ.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <>
          {resultQ.isFetching ? (
            <div className="text-muted-foreground text-xs" role="status">
              {t('staleNotice')}
            </div>
          ) : null}
          <BacktestResults result={resultQ.data} />
        </>
      )}
    </div>
  );
}
