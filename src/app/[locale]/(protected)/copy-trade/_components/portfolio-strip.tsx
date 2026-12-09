'use client';

import { useTranslations } from 'next-intl';
import { ChevronRightIcon } from 'lucide-react';
import { cn } from 'cn';
import { Link } from '@/i18n/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { CopyBadge } from '@/components/shared/copy-trade/copy-badge';
import { countConfigsForAccount } from '@/lib/copy-trade';
import { accountStatusLabelKey } from '@/lib/copy-trade';
import { formatDateTimeUtc, formatSignedUsd, formatUsd } from '@/lib/trader-format';
import type { CopyConfig, PaperAccountSummary } from '@/types/copy-trade';

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-muted-foreground text-[11px]">{label}</div>
      <div className={cn('text-sm font-semibold tabular-nums', tone)}>{value}</div>
    </div>
  );
}

export function PortfolioStrip({
  accounts,
  configs,
  isLoading,
}: {
  accounts: PaperAccountSummary[];
  configs: CopyConfig[];
  isLoading: boolean;
}) {
  const t = useTranslations('copyTrade');

  if (isLoading && accounts.length === 0) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-label={t('accountsTitle')}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <ul className="bg-surface border-border-subtle divide-border-subtle divide-y overflow-hidden rounded-xl border">
      {accounts.map((account) => {
        const counts = countConfigsForAccount(configs, account.id);
        const pnlTone =
          account.unrealized_pnl > 0
            ? 'text-financial-positive'
            : account.unrealized_pnl < 0
              ? 'text-financial-negative'
              : undefined;
        return (
          <li key={account.id}>
            <Link
              href={`/copy-trade/${account.id}`}
              className="hover:bg-interactive-hover grid grid-cols-2 gap-x-3 gap-y-2 px-3 py-3 transition-colors sm:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))_auto] sm:items-center sm:gap-4"
            >
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold">{account.name}</span>
                  <CopyBadge
                    tone={
                      account.status === 'ARCHIVED'
                        ? 'bg-copy-manual/10 text-copy-manual border-copy-manual/30'
                        : 'bg-copy-copied/10 text-copy-copied border-copy-copied/30'
                    }
                  >
                    {t(accountStatusLabelKey(account.status))}
                  </CopyBadge>
                </div>
                <div className="text-muted-foreground text-[11px]">
                  {formatDateTimeUtc(account.created_at) ?? '—'}
                </div>
              </div>

              <Metric label={t('equity')} value={formatUsd(account.equity) ?? '—'} />
              <Metric
                label={t('unrealizedPnl')}
                value={formatSignedUsd(account.unrealized_pnl)}
                tone={pnlTone}
              />
              <Metric label={t('openPositions')} value={String(account.open_positions)} />
              <Metric
                label={t('configs')}
                value={`${t('triggerAuto')} ${counts.auto} · ${t('triggerManual')} ${counts.manual}`}
              />

              <span className="text-muted-foreground hidden justify-self-end sm:block" aria-hidden>
                <ChevronRightIcon className="size-4" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
