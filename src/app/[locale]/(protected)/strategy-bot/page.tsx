'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { LayoutGridIcon, PlusIcon, SparklesIcon } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { CreateStrategyDialog } from '@/components/shared/strategy-bot/create-strategy-dialog';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { useStrategies } from '@/hooks/use-strategy-bot';
import { useAuthStore } from '@/lib/stores/auth';
import { cn } from 'cn';
import { StrategyListTable } from './_components/strategy-list-table';

export default function StrategyBotPage() {
  const t = useTranslations('strategyBot');
  const tc = useTranslations('common');
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const authLoading = useAuthStore((s) => s.isLoading);
  const [createOpen, setCreateOpen] = useState(false);

  const strategiesQ = useStrategies(1, 20, { enabled: isAuthenticated });
  const items = strategiesQ.data?.items ?? [];
  const gate = useAuthGate({
    isAuthenticated,
    isLoading: authLoading || (isAuthenticated && strategiesQ.isLoading),
    error: strategiesQ.error,
  });

  return (
    <div className="flex flex-1 flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground text-sm">{t('subtitle')}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/strategy-bot/workspace"
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            <LayoutGridIcon className="size-4" aria-hidden="true" />
            {t('workspaceOpen')}
          </Link>
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <PlusIcon className="size-4" aria-hidden="true" />
            {t('newStrategy')}
          </Button>
        </div>
      </header>

      {gate === 'loading' ? (
        <div className="flex flex-col gap-2" role="status" aria-label={tc('loading')}>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : gate === 'unauthenticated' ? (
        <div className="text-muted-foreground py-12 text-center">
          <p>{t('authRequired')}</p>
          <div className="mt-4 inline-flex">
            <ConnectWalletButton />
          </div>
        </div>
      ) : gate === 'error' ? (
        <div
          role="alert"
          className="bg-danger-subtle text-danger flex flex-wrap items-center gap-2 rounded-md p-3 text-sm"
        >
          {t('errorTitle')}
          <Button variant="link" size="sm" onClick={() => void strategiesQ.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-surface border-border-subtle flex flex-col items-center gap-3 rounded-xl border px-4 py-12 text-center">
          <span className="bg-primary-subtle text-primary-text flex size-10 items-center justify-center rounded-full">
            <SparklesIcon className="size-5" aria-hidden="true" />
          </span>
          <p className="text-base font-medium">{t('emptyTitle')}</p>
          <p className="text-muted-foreground max-w-md text-sm">{t('emptyHint')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(true)}>
            <PlusIcon className="size-4" aria-hidden="true" />
            {t('newStrategy')}
          </Button>
        </div>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-text-secondary text-sm font-semibold">{t('strategiesTitle')}</h2>
            {strategiesQ.isFetching && (
              <span className="text-text-muted text-xs" aria-live="polite">
                {t('staleNotice')}
              </span>
            )}
          </div>
          <StrategyListTable items={items} />
        </section>
      )}

      <CreateStrategyDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(detail) => router.push(`/strategy-bot/${detail.id}`)}
      />
    </div>
  );
}
