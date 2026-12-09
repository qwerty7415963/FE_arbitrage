'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { CopyBadge } from '@/components/shared/copy-trade/copy-badge';
import { accountStatusLabelKey } from '@/lib/copy-trade';
import { formatDecimal, formatSignedUsd, formatUsd } from '@/lib/trader-format';
import type { PaperAccountSummary } from '@/types/copy-trade';

function PnlTone(value: number): string | undefined {
  if (value > 0) return 'text-financial-positive';
  if (value < 0) return 'text-financial-negative';
  return undefined;
}

export function EquityRail({ account }: { account: PaperAccountSummary }) {
  const t = useTranslations('copyTrade');

  return (
    <aside className="lg:sticky lg:top-4 lg:self-start">
      <div className="bg-surface border-border-subtle flex flex-col gap-4 rounded-xl border p-4">
        <div>
          <div className="text-muted-foreground text-xs font-medium">{t('equity')}</div>
          <div className="text-3xl leading-tight font-semibold tabular-nums">
            {formatUsd(account.equity) ?? '—'}
          </div>
          <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums">
            <span>
              {t('cash')}: {formatUsd(account.cash_balance) ?? '—'}
            </span>
            {typeof account.open_positions === 'number' && (
              <span>
                {t('openPositions')}: {account.open_positions}
              </span>
            )}
          </div>
        </div>

        <dl className="border-border-subtle grid grid-cols-2 gap-x-3 gap-y-3 border-t pt-3">
          <div>
            <dt className="text-muted-foreground text-[11px]">{t('unrealizedPnl')}</dt>
            <dd
              className={cn('text-sm font-semibold tabular-nums', PnlTone(account.unrealized_pnl))}
            >
              {formatSignedUsd(account.unrealized_pnl)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-[11px]">{t('realizedPnl')}</dt>
            <dd className={cn('text-sm font-semibold tabular-nums', PnlTone(account.realized_pnl))}>
              {formatSignedUsd(account.realized_pnl)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-[11px]">{t('leverage')}</dt>
            <dd className="text-sm font-semibold tabular-nums">
              {formatDecimal(account.leverage) ?? '—'}×
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-[11px]">{t('hedgeMode')}</dt>
            <dd className="text-sm font-semibold">
              {account.hedge_mode ? t('hedgeOn') : t('hedgeOff')}
            </dd>
          </div>
        </dl>

        <div className="flex items-center gap-2">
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
      </div>
    </aside>
  );
}
