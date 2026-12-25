'use client';

import { use } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { SessionMonitor } from '@/components/shared/strategy-bot/session-monitor';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { useSessionDetail, useStopSession } from '@/hooks/use-strategy-bot';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthStore } from '@/lib/stores/auth';

export default function SessionMonitorPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  return <SessionMonitorContent sessionId={sessionId} />;
}

function SessionMonitorContent({ sessionId }: { sessionId: string }) {
  const t = useTranslations('strategyBot');
  const tc = useTranslations('common');
  const toast = useToast();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setConnectModalOpen = useAuthStore((s) => s.setConnectModalOpen);
  const sessionQ = useSessionDetail(sessionId);
  const stopSession = useStopSession();
  const session = sessionQ.data;
  const isLoading = sessionQ.isLoading && sessionQ.data === undefined;
  const gate = useAuthGate({ isAuthenticated, isLoading, error: sessionQ.error });

  async function handleStop() {
    if (!session) return;
    try {
      await stopSession.mutateAsync(session.strategy_id);
      toast.showSuccess(t('sessionStoppedToast'));
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  const backHref = session ? `/strategy-bot/${session.strategy_id}` : '/strategy-bot';

  return (
    <div className="flex flex-1 flex-col gap-4">
      <nav aria-label="breadcrumb">
        <Link
          href={backHref}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeftIcon className="size-4" />
          {session ? t('sessionBackToStrategy') : t('backToList')}
        </Link>
      </nav>

      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">{t('sessionMonitorTitle')}</h1>
        <p className="text-muted-foreground text-xs">{t('sessionPollingHint')}</p>
      </header>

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
        <div className="flex flex-col gap-4" role="status" aria-label={t('sessionLoading')}>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : gate === 'error' || !session ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          {sessionQ.error instanceof ApiError && sessionQ.error.status === 404
            ? t('sessionNotFound')
            : t('sessionErrorTitle')}{' '}
          <Button variant="link" size="sm" onClick={() => sessionQ.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <div className="bg-surface border-border-subtle rounded-xl border p-4">
          <SessionMonitor
            session={session}
            updating={sessionQ.isFetching}
            onStop={() => void handleStop()}
            stopping={stopSession.isPending}
          />
        </div>
      )}
    </div>
  );
}
