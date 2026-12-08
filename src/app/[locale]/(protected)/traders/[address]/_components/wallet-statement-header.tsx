'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import { CopyAddress } from '@/components/shared/traders/copy-address';
import {
  formatDateTimeUtc,
  formatDecimal,
  formatPercent,
  formatRelativeTime,
  formatSignedUsd,
  formatUsd,
  shortAddress,
} from '@/lib/trader-format';
import type {
  BalancesSnapshot,
  DiscoverySource,
  OpenPosition,
  PerformanceMetrics,
  PeriodMetrics,
  PositionSummary,
  RegistryEntry,
} from '@/types/trader';
import {
  BellIcon,
  BellOffIcon,
  ChevronDownIcon,
  PencilIcon,
  TrophyIcon,
  UserRoundCheckIcon,
  UserRoundPlusIcon,
} from 'lucide-react';

const NULL_GLYPH = '—';

const SOURCE_LABEL_KEYS: Record<DiscoverySource, string> = {
  leaderboard: 'sourceLeaderboard',
  ws_trade: 'sourceWsTrade',
  both: 'sourceBoth',
  manual: 'sourceManual',
};

/** Sum of non-null `unrealized_pnl` rows; null when no row carries a value. */
export function sumUnrealizedPnl(positions: OpenPosition[]): number | null {
  let total = 0;
  let seen = false;
  for (const p of positions) {
    if (p.unrealized_pnl === null || p.unrealized_pnl === undefined) continue;
    total += p.unrealized_pnl;
    seen = true;
  }
  return seen ? total : null;
}

export interface WalletStatementHeaderProps {
  registry: RegistryEntry;
  summary: PositionSummary | null;
  positions: OpenPosition[];
  metrics: PeriodMetrics | PerformanceMetrics | null;
  /** Live perp + spot balances; total account value comes from here. */
  balances?: BalancesSnapshot | null;
  metricsSource?: string | null;
  /** positions.as_of ?? positions.summary.as_of ?? metrics.metrics_as_of. */
  lastUpdated: string | null;
  isRefreshing?: boolean;
  refreshing?: boolean;
  onAdd?: () => void;
  isFollowed?: boolean | null;
  notifyEnabled?: boolean;
  alias?: string | null;
  inGroups?: { id: string; name: string }[];
  telegramConnected?: boolean;
  onToggleFollow?: () => void;
  onToggleNotify?: () => void;
  onRename?: (alias: string) => void;
}

function BalanceItem({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 lg:px-4 lg:first:pl-0 lg:last:pr-0">
      <dt className="text-label text-xs leading-4 font-medium sm:text-[13px]">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums sm:text-xl">{value}</dd>
      {children}
    </div>
  );
}

export function WalletStatementHeader({
  registry,
  summary,
  positions,
  metrics,
  balances,
  metricsSource,
  lastUpdated,
  isRefreshing,
  refreshing,
  onAdd,
  isFollowed,
  notifyEnabled,
  alias,
  inGroups = [],
  telegramConnected = false,
  onToggleFollow,
  onToggleNotify,
  onRename,
}: WalletStatementHeaderProps) {
  const t = useTranslations('traders');
  const isUpdating = !!(isRefreshing || refreshing);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [aliasDraft, setAliasDraft] = useState(alias ?? '');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(max-width: 1023px)');
    // Sync once after hydration (initial render stays closed for a stable SSR
    // match); the subscription below handles later viewport changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDetailsOpen(query.matches);
    const onChange = (event: MediaQueryListEvent) => setDetailsOpen(event.matches);
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    }
    query.addListener(onChange);
    return () => query.removeListener(onChange);
  }, []);

  const walletShort = shortAddress(registry.wallet_address);
  const nameCandidate = (alias?.trim() || registry.display_name?.trim() || '').trim();
  const nameIsAddress =
    !nameCandidate ||
    nameCandidate.toLowerCase() === registry.wallet_address.toLowerCase() ||
    nameCandidate.toLowerCase() === walletShort.toLowerCase();
  const hasName = !nameIsAddress;
  const title = hasName ? nameCandidate : registry.wallet_address;
  const initial = (title.trim().charAt(0) || '?').toUpperCase();
  const updatedAgo = lastUpdated ? formatRelativeTime(lastUpdated) : null;

  const metricsAny = metrics as
    | (
        | PeriodMetrics
        | PerformanceMetrics
        | (Record<string, unknown> & (PeriodMetrics | PerformanceMetrics))
      )
    | null;
  const metricsAccountValue =
    (metricsAny as Record<string, unknown> | null)?.account_value !== undefined
      ? ((metricsAny as Record<string, unknown>).account_value as number | null)
      : null;
  const perpAccountValue = balances?.perp?.account_value ?? summary?.account_value ?? null;
  const spotAvailable = balances?.spot?.available_usd ?? null;
  const totalAccountValue =
    balances?.total_account_value ?? metricsAccountValue ?? summary?.account_value ?? null;
  const totalNotional =
    (metricsAny as Record<string, unknown> | null)?.total_ntl_pos !== undefined
      ? ((metricsAny as Record<string, unknown>).total_ntl_pos as number | null)
      : (summary?.total_ntl_pos ?? null);
  const totalMargin =
    (metricsAny as Record<string, unknown> | null)?.total_margin_used !== undefined
      ? ((metricsAny as Record<string, unknown>).total_margin_used as number | null)
      : (summary?.total_margin_used ?? null);
  const perpAccountForRatio = perpAccountValue ?? metricsAccountValue;
  const hasAccountValue = perpAccountForRatio !== null && perpAccountForRatio > 0;

  const available = (() => {
    const withdrawable = balances?.perp?.withdrawable;
    if (withdrawable != null || spotAvailable != null) {
      return (withdrawable ?? 0) + (spotAvailable ?? 0);
    }
    return totalAccountValue === null || totalMargin === null
      ? null
      : totalAccountValue - totalMargin;
  })();
  const unrealized =
    (metricsAny as Record<string, unknown> | null)?.unrealized_pnl !== undefined
      ? ((metricsAny as Record<string, unknown>).unrealized_pnl as number | null)
      : sumUnrealizedPnl(positions);
  const unrealizedTone =
    unrealized === null || unrealized === 0
      ? undefined
      : unrealized > 0
        ? 'text-financial-positive'
        : 'text-destructive';
  const marginUsage =
    hasAccountValue && totalMargin !== null ? (totalMargin / perpAccountForRatio) * 100 : null;
  const accountLeverage =
    hasAccountValue && totalNotional !== null ? totalNotional / perpAccountForRatio : null;
  const pnlSource = metrics && 'pnl_source' in metrics ? metrics.pnl_source : undefined;
  const roiSource = metrics && 'roi_source' in metrics ? metrics.roi_source : undefined;

  const statusParts = [
    isUpdating ? t('updating') : null,
    metrics ? t(metrics.data_status === 'error' ? 'statusError' : 'statusReady') : null,
    updatedAgo ? t('lastUpdated', { time: updatedAgo }) : null,
    metrics?.metrics_as_of
      ? t('metricsAsOf', { time: formatRelativeTime(metrics.metrics_as_of) ?? '' })
      : null,
    metricsSource === 'synced' ? t('syncedMetrics') : null,
    metrics?.is_partial ? t('partialData') : null,
  ].filter((part): part is string => part !== null);

  return (
    <section
      aria-label={title}
      className="bg-surface border-border-subtle flex min-w-0 flex-col gap-3 rounded-xl border p-3 sm:gap-4 sm:p-4"
    >
      <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden
              className="bg-primary-subtle text-primary-text flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-semibold sm:h-11 sm:w-11 sm:text-lg"
            >
              {initial}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {hasName ? (
                <>
                  <h1 className="truncate text-lg leading-tight font-semibold sm:text-xl">
                    {title}
                  </h1>
                  <CopyAddress address={registry.wallet_address} short={false} responsive />
                </>
              ) : (
                <h1 className="min-w-0 leading-tight font-semibold">
                  <CopyAddress
                    address={registry.wallet_address}
                    short={false}
                    responsive
                    textClassName="font-mono text-base font-semibold break-all sm:text-sm md:text-base lg:text-lg"
                  />
                </h1>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="bg-muted text-foreground rounded-full px-2 py-0.5 text-xs font-medium capitalize">
                  {registry.venue}
                </span>
                {registry.discovery_source === 'leaderboard' && (
                  <span
                    role="img"
                    aria-label={t('sourceLeaderboard')}
                    title={t('sourceLeaderboard')}
                    className="bg-primary-subtle text-primary-text flex h-6 w-6 items-center justify-center rounded-full"
                  >
                    <TrophyIcon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                )}
                {isFollowed && (
                  <span className="bg-primary-subtle text-primary-text rounded-full px-2 py-0.5 text-xs font-medium">
                    {t('following')}
                  </span>
                )}
                {inGroups.map((g) => (
                  <Link
                    key={g.id}
                    href={`/groups/${g.id}`}
                    title={g.name}
                    aria-label={g.name}
                    className="bg-muted text-foreground hover:bg-interactive-hover inline-block max-w-[12rem] truncate rounded-full px-2 py-0.5 text-xs font-medium"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              {onToggleFollow && (
                <Button
                  type="button"
                  variant={isFollowed ? 'outline' : 'default'}
                  size="default"
                  onClick={onToggleFollow}
                  aria-label={isFollowed ? t('unfollow') : t('follow')}
                  className="shrink-0"
                >
                  {isFollowed ? (
                    <UserRoundCheckIcon className="size-4" aria-hidden />
                  ) : (
                    <UserRoundPlusIcon className="size-4" aria-hidden />
                  )}
                  <span className="hidden sm:inline">
                    {isFollowed ? t('unfollow') : t('follow')}
                  </span>
                </Button>
              )}
              {isFollowed && onToggleNotify && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={notifyEnabled ? 'Mute Telegram alerts' : 'Enable Telegram alerts'}
                  title={notifyEnabled ? 'Telegram alerts on' : 'Telegram alerts off'}
                  onClick={onToggleNotify}
                  disabled={!telegramConnected}
                >
                  {notifyEnabled ? (
                    <BellIcon className="size-4" aria-hidden />
                  ) : (
                    <BellOffIcon className="size-4" aria-hidden />
                  )}
                </Button>
              )}
              {isFollowed && onRename && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('renameWallet')}
                  title={t('renameWallet')}
                  onClick={() => {
                    setAliasDraft(alias ?? '');
                    setRenameOpen(true);
                  }}
                >
                  <PencilIcon className="size-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>

          <p className="text-muted-foreground text-xs">
            {statusParts.length > 0 ? statusParts.join(' · ') : NULL_GLYPH}
          </p>

          <details
            open={detailsOpen}
            onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
            className="group"
          >
            <summary className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium [&::-webkit-details-marker]:hidden">
              <ChevronDownIcon
                className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
                aria-hidden
              />
              {t('details')}
            </summary>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 pt-2 text-sm sm:grid-cols-4 sm:gap-4 [&_dd]:break-words [&>div]:min-w-0">
              <div>
                <dt className="text-muted-foreground text-xs">{t('firstSeen')}</dt>
                <dd>{formatDateTimeUtc(registry.first_seen_at) ?? NULL_GLYPH}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t('lastSeen')}</dt>
                <dd>{formatDateTimeUtc(registry.last_seen_at) ?? NULL_GLYPH}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t('colLastTrade')}</dt>
                <dd title={formatDateTimeUtc(registry.last_trade_at) ?? undefined}>
                  {formatRelativeTime(registry.last_trade_at) ?? NULL_GLYPH}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t('discoverySource')}</dt>
                <dd>{t(SOURCE_LABEL_KEYS[registry.discovery_source])}</dd>
              </div>
              {pnlSource && (
                <div>
                  <dt className="text-muted-foreground text-xs">{t('pnlSource')}</dt>
                  <dd>{pnlSource}</dd>
                </div>
              )}
              {roiSource && (
                <div>
                  <dt className="text-muted-foreground text-xs">{t('roiSource')}</dt>
                  <dd>{roiSource}</dd>
                </div>
              )}
            </dl>
          </details>
        </div>

        <div className="flex min-w-0 flex-col gap-3 border-t pt-3 lg:items-end lg:border-t-0 lg:pt-0 lg:text-right">
          <div className="min-w-0">
            <span className="text-label block text-[13px] font-medium">
              {t('totalAccountValue')}
            </span>
            <span className="block text-[clamp(1.75rem,8vw,2.5rem)] leading-none font-semibold tracking-tight tabular-nums">
              {formatUsd(totalAccountValue) ?? NULL_GLYPH}
            </span>
            {(perpAccountValue !== null || spotAvailable !== null) && (
              <span className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums">
                {perpAccountValue !== null && (
                  <span>
                    {t('perpAccount')}: {formatUsd(perpAccountValue) ?? NULL_GLYPH}
                  </span>
                )}
                {spotAvailable !== null && (
                  <span>
                    {t('spotAvailable')}: {formatUsd(spotAvailable) ?? NULL_GLYPH}
                  </span>
                )}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-x-6 sm:gap-y-2 lg:justify-end">
            <div className="min-w-0">
              <span className="text-label block text-[13px] font-medium">{t('unrealizedPnl')}</span>
              <span
                className={cn(
                  'block text-lg font-semibold tabular-nums sm:text-xl',
                  unrealizedTone,
                )}
              >
                {formatSignedUsd(unrealized)}
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-label block text-[13px] font-medium">
                {t('availableMargin')}
              </span>
              <span className="block text-lg font-semibold tabular-nums sm:text-xl">
                {formatUsd(available) ?? NULL_GLYPH}
              </span>
            </div>
          </div>
        </div>
      </div>

      <dl className="lg:divide-border grid grid-cols-2 gap-x-3 gap-y-3 border-t pt-3 sm:grid-cols-4 sm:gap-4 lg:divide-x">
        <BalanceItem label={t('totalNotional')} value={formatUsd(totalNotional) ?? NULL_GLYPH} />
        <BalanceItem label={t('totalMargin')} value={formatUsd(totalMargin) ?? NULL_GLYPH} />
        <BalanceItem label={t('marginUsage')} value={formatPercent(marginUsage, 1) ?? NULL_GLYPH}>
          {marginUsage !== null && (
            <div
              role="progressbar"
              aria-label={t('marginUsage')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(marginUsage * 10) / 10}
              className="bg-muted mt-1 h-1.5 w-full max-w-24 overflow-hidden rounded-full"
            >
              <div
                className={cn(
                  'h-full rounded-full',
                  marginUsage > 70 ? 'bg-warning' : 'bg-primary',
                )}
                style={{ width: `${Math.min(100, Math.max(0, marginUsage))}%` }}
              />
            </div>
          )}
        </BalanceItem>
        <BalanceItem
          label={t('accountLeverage')}
          value={accountLeverage === null ? NULL_GLYPH : `${formatDecimal(accountLeverage)}×`}
        />
      </dl>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('renameWallet')}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Input
              autoFocus
              value={aliasDraft}
              maxLength={100}
              placeholder={registry.display_name ?? shortAddress(registry.wallet_address)}
              onChange={(e) => setAliasDraft(e.target.value)}
              aria-label={t('renameWallet')}
            />
            <p className="text-muted-foreground text-xs">{t('renameWalletHint')}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setRenameOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => {
                onRename?.(aliasDraft.trim());
                setRenameOpen(false);
              }}
            >
              {t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
