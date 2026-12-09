'use client';

import { useTranslations } from 'next-intl';
import { ArrowLeftRightIcon, Loader2Icon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CopyBadge } from '@/components/shared/copy-trade/copy-badge';
import { signalReasonKey, signalStatusLabelKey, signalStatusToneClass } from '@/lib/copy-trade';
import { formatDateTimeUtc, formatDecimal, formatPrice } from '@/lib/trader-format';
import type { CopySignal } from '@/types/copy-trade';

export function SignalFeed({
  signals,
  isLoading,
  error,
  onRetry,
  onExecute,
  executingId,
}: {
  signals: CopySignal[];
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  onExecute: (id: string) => void;
  executingId?: string | null;
}) {
  const t = useTranslations('copyTrade');

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-label={t('signals')}>
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm">
        {t('errorTitle')}{' '}
        {onRetry ? (
          <Button variant="link" size="sm" onClick={onRetry}>
            {t('retry')}
          </Button>
        ) : null}
      </div>
    );
  }

  if (signals.length === 0) {
    return <div className="text-muted-foreground py-8 text-center text-sm">{t('noSignals')}</div>;
  }

  return (
    <ul className="divide-border-subtle divide-y">
      {signals.map((signal) => {
        const isPending = signal.status === 'PENDING';
        const showReason = Boolean(signal.reason) && !isPending;
        const isExecuting = executingId === signal.id;
        return (
          <li
            key={signal.id}
            className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{signal.coin}</span>
                  <span
                    className={cn(
                      'text-xs font-medium',
                      signal.side.toUpperCase() === 'LONG' || signal.side.toUpperCase() === 'BUY'
                        ? 'text-direction-long'
                        : 'text-direction-short',
                    )}
                  >
                    {signal.side}
                  </span>
                  <CopyBadge tone="bg-copy-manual/10 text-copy-manual border-copy-manual/30">
                    {signal.dir === 'open' ? t('open') : t('close')}
                  </CopyBadge>
                </div>
                <div className="text-muted-foreground text-xs tabular-nums">
                  {formatDecimal(signal.size)} @ {formatPrice(signal.price) ?? '—'} ·{' '}
                  {formatDateTimeUtc(signal.created_at) ?? '—'}
                </div>
              </div>

              <ArrowLeftRightIcon className="text-muted-foreground size-4 shrink-0" aria-hidden />

              <div className="min-w-0">
                <CopyBadge tone={signalStatusToneClass(signal.status)}>
                  {t(signalStatusLabelKey(signal.status))}
                </CopyBadge>
                {showReason ? (
                  <div className="text-muted-foreground mt-1 text-[11px]">
                    {t(signalReasonKey(signal.reason))}
                  </div>
                ) : null}
              </div>
            </div>

            {isPending ? (
              <Button
                size="sm"
                onClick={() => onExecute(signal.id)}
                disabled={isExecuting}
                aria-label={`${t('copySignal')} ${signal.coin}`}
              >
                {isExecuting ? <Loader2Icon className="mr-1 size-3.5 animate-spin" /> : null}
                {isExecuting ? t('executing') : t('copy')}
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
