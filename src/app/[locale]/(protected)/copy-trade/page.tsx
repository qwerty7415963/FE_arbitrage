'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { useAuthStore } from '@/lib/stores/auth';
import { useCopyAccounts, useCopyConfigs } from '@/hooks/use-copy-trade';
import { useCopyTradeFeature } from '@/hooks/use-feature-flags';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { CreateAccountDialog } from '@/components/shared/copy-trade/create-account-dialog';
import { PortfolioStrip } from './_components/portfolio-strip';

export default function CopyTradePage() {
  const { copyTradeEnabled, pending } = useCopyTradeFeature();
  if (pending) {
    return (
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    );
  }
  if (!copyTradeEnabled) {
    return <CopyTradeDisabled />;
  }
  return <CopyTradeContent />;
}

function CopyTradeDisabled() {
  const t = useTranslations('copyTrade');
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{t('featureDisabledTitle')}</h1>
      <p className="text-muted-foreground max-w-md text-sm">{t('featureDisabledHint')}</p>
    </div>
  );
}

function CopyTradeContent() {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setConnectModalOpen = useAuthStore((s) => s.setConnectModalOpen);
  const [createOpen, setCreateOpen] = useState(false);

  const accountsQ = useCopyAccounts();
  const configsQ = useCopyConfigs();
  const accounts = accountsQ.data ?? [];
  const isLoading = accountsQ.isLoading && accountsQ.data === undefined;
  const gate = useAuthGate({ isAuthenticated, isLoading, error: accountsQ.error });

  return (
    <div className="flex flex-1 flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground text-sm">{t('subtitle')}</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} disabled={!isAuthenticated}>
          {t('newAccount')}
        </Button>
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
      ) : gate === 'error' ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm">
          {t('errorTitle')}{' '}
          <Button variant="link" size="sm" onClick={() => accountsQ.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {accountsQ.isFetching && accounts.length > 0 ? (
            <div className="text-muted-foreground text-xs" role="status">
              {t('staleNotice')}
            </div>
          ) : null}

          {isLoading ? (
            <div className="flex flex-col gap-2" role="status" aria-label={t('accountsTitle')}>
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="text-muted-foreground rounded-xl border border-dashed py-12 text-center">
              <p className="text-foreground font-medium">{t('emptyAccounts')}</p>
              <p className="mt-1 text-sm">{t('emptyAccountsHint')}</p>
              <Button variant="outline" className="mt-4" onClick={() => setCreateOpen(true)}>
                {t('newAccount')}
              </Button>
            </div>
          ) : (
            <PortfolioStrip
              accounts={accounts}
              configs={configsQ.data ?? []}
              isLoading={isLoading}
            />
          )}
        </div>
      )}

      <CreateAccountDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
