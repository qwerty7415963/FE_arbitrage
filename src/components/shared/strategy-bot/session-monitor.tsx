'use client';

import { useTranslations } from 'next-intl';
import { CircleStopIcon, ExternalLinkIcon, Loader2Icon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import {
  formatDateTimeUtc,
  formatNumber,
  formatPrice,
  formatSignedUsd,
  formatUsd,
} from '@/lib/trader-format';
import { strategyModeLabelKey } from '@/lib/strategy-bot';
import { SessionStatusBadge } from './status-badges';
import type { SessionDetail } from '@/types/strategy-bot';

interface SessionMonitorProps {
  session: SessionDetail;
  onStop?: () => void;
  stopping?: boolean;
  updating?: boolean;
  showMonitorLink?: boolean;
}

function DetailItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-muted-foreground text-[11px]">{label}</dt>
      <dd className="truncate text-sm font-medium tabular-nums">{children}</dd>
    </div>
  );
}

export function SessionMonitor({
  session,
  onStop,
  stopping = false,
  updating = false,
  showMonitorLink = false,
}: SessionMonitorProps) {
  const t = useTranslations('strategyBot');
  const account = session.account;
  const checkpoint = session.checkpoint;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SessionStatusBadge status={session.status} />
        <span className="text-muted-foreground text-xs">
          {t(strategyModeLabelKey(session.mode))}
        </span>
        {updating ? (
          <span className="text-muted-foreground text-xs" role="status">
            {t('sessionUpdating')}
          </span>
        ) : null}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {showMonitorLink ? (
            <Link href={`/strategy-bot/sessions/${session.id}`}>
              <Button size="sm" variant="outline">
                <ExternalLinkIcon className="mr-1 size-4" />
                {t('sessionMonitorLink')}
              </Button>
            </Link>
          ) : null}
          {onStop && session.status === 'RUNNING' ? (
            <Button size="sm" variant="destructive" onClick={onStop} disabled={stopping}>
              {stopping ? (
                <Loader2Icon className="mr-1 size-4 animate-spin" />
              ) : (
                <CircleStopIcon className="mr-1 size-4" />
              )}
              {stopping ? t('sessionStopping') : t('sessionStop')}
            </Button>
          ) : null}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
        <DetailItem label={t('sessionId')}>
          <span className="font-mono text-xs break-all">{session.id}</span>
        </DetailItem>
        <DetailItem label={t('sessionStrategyId')}>
          <span className="font-mono text-xs break-all">{session.strategy_id}</span>
        </DetailItem>
        <DetailItem label={t('sessionVenueId')}>
          <span className="font-mono text-xs break-all">{session.venue_id}</span>
        </DetailItem>
        <DetailItem label={t('sessionInstrumentId')}>
          <span className="font-mono text-xs break-all">{session.instrument_id}</span>
        </DetailItem>
        {session.venue_account_id ? (
          <DetailItem label={t('sessionVenueAccountId')}>
            <span className="font-mono text-xs break-all">{session.venue_account_id}</span>
          </DetailItem>
        ) : null}
        {session.started_at ? (
          <DetailItem label={t('sessionStartedAt')}>
            {formatDateTimeUtc(session.started_at)}
          </DetailItem>
        ) : null}
        {session.ended_at ? (
          <DetailItem label={t('sessionEndedAt')}>{formatDateTimeUtc(session.ended_at)}</DetailItem>
        ) : null}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="border-border-subtle flex flex-col gap-2 rounded-lg border p-3">
          <h3 className="text-sm font-semibold tracking-tight">{t('sessionCheckpointTitle')}</h3>
          {checkpoint ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              <DetailItem label={t('checkpointSchema')}>{checkpoint.schema_version}</DetailItem>
              <DetailItem label={t('checkpointCursor')}>{checkpoint.event_cursor}</DetailItem>
              <DetailItem label={t('checkpointCreated')}>
                {formatDateTimeUtc(checkpoint.created_at)}
              </DetailItem>
            </dl>
          ) : (
            <p className="text-muted-foreground text-sm">{t('checkpointNone')}</p>
          )}
        </section>

        <section className="border-border-subtle flex flex-col gap-2 rounded-lg border p-3">
          <h3 className="text-sm font-semibold tracking-tight">{t('sessionAccountTitle')}</h3>
          {account ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
              <DetailItem label={t('accountPositionQty')}>
                {formatNumber(account.position_qty, 8)}
              </DetailItem>
              <DetailItem label={t('accountAvgEntry')}>
                {formatPrice(account.avg_entry) ?? '—'}
              </DetailItem>
              <DetailItem label={t('accountRealizedPnl')}>
                <span
                  className={
                    account.realized_pnl > 0
                      ? 'text-financial-positive'
                      : account.realized_pnl < 0
                        ? 'text-financial-negative'
                        : undefined
                  }
                >
                  {formatSignedUsd(account.realized_pnl)}
                </span>
              </DetailItem>
              <DetailItem label={t('accountEquity')}>{formatUsd(account.equity) ?? '—'}</DetailItem>
              <DetailItem label={t('accountBalance')}>
                {formatUsd(account.balance) ?? '—'}
              </DetailItem>
              <DetailItem label={t('accountMarkPrice')}>
                {formatPrice(account.mark_price) ?? '—'}
              </DetailItem>
            </dl>
          ) : (
            <p className="text-muted-foreground text-sm">{t('accountNone')}</p>
          )}
        </section>
      </div>
    </div>
  );
}
