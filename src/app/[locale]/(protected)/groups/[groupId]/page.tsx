'use client';

import { use, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Link, useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/infrastructure/api-client';
import { mapErrorCode } from '@/lib/error-mapping';
import {
  getGroupPositions,
  getGroupStats,
  getTraderGroup,
  listGroupMembers,
  removeGroupMembers,
  updateGroupMembers,
} from '@/services/traders';
import { useTraderGroups, useUpdateTraderGroup } from '@/hooks/use-trader-groups';
import { useAuthStore } from '@/lib/stores/auth';
import { useFollowMutations } from '@/hooks/use-follows';
import { AddToTraderGroupModal } from '@/components/shared/traders/add-to-trader-group-modal';
import { useTelegramStatus } from '@/hooks/use-telegram';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { CopyAddress } from '@/components/shared/traders/copy-address';
import { NULL_DISPLAY } from '@/components/shared/traders/trader-table';
import {
  formatDecimal,
  formatPercent,
  formatSignedPercent,
  formatSignedUsd,
  formatUsd,
} from '@/lib/trader-format';
import type { GroupPositionsResponse, GroupStats, TraderGroup, TraderMember } from '@/types/trader';
import { cn } from 'cn';
import {
  BellIcon,
  BellOffIcon,
  CheckIcon,
  FolderPlusIcon,
  PencilIcon,
  RadarIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { GroupForm } from '../_components/group-form';
import { DeleteGroupDialog } from '../_components/delete-group-dialog';
import { GroupPerformanceChart } from './_components/group-performance-chart';
import { GroupExposure } from './_components/group-exposure';
import { GroupActivityTimeline } from './_components/group-activity-timeline';
import { GroupAlertsPanel } from './_components/group-alerts-panel';
import { GroupKpiStrip } from './_components/group-kpi-strip';
import { GroupDetailSidebar } from './_components/group-detail-sidebar';
import { SectionPanel } from './_components/section-panel';
import { Pagination } from '@/components/shared/pagination';

const PAGE_SIZE = 10;
const RANGES = ['1D', '7D', '30D'] as const;
const TABS = ['overview', 'positions', 'members', 'activity', 'alerts'] as const;
const STATUS_LABEL = {
  ready: 'statusReady',
  partial: 'statusPartial',
  stale: 'statusStale',
  empty: 'statusEmpty',
  error: 'statusError',
} as const;
const STATUS_TONE: Record<string, string> = {
  ready: 'bg-success-subtle text-success',
  partial: 'bg-warning-subtle text-warning',
  stale: 'bg-warning-subtle text-warning',
  empty: 'bg-muted text-muted-foreground',
  error: 'bg-danger-subtle text-danger',
};

export default function GroupDetailPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = use(params);
  const t = useTranslations('groups');
  const tt = useTranslations('traders');
  const tc = useTranslations('common');
  const te = useTranslations();
  const router = useRouter();
  const { toggleNotify } = useFollowMutations();
  // Warm the shared group cache on entry so the follow picker opens instantly.
  useTraderGroups();
  const updateGroup = useUpdateTraderGroup();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setConnectModalOpen = useAuthStore((s) => s.setConnectModalOpen);
  const [group, setGroup] = useState<TraderGroup | null>(null);
  const telegramStatus = useTelegramStatus({ enabled: isAuthenticated });
  const [isLoadingGroup, setIsLoadingGroup] = useState(true);
  const [groupError, setGroupError] = useState<unknown>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [members, setMembers] = useState<TraderMember[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [addTarget, setAddTarget] = useState<TraderMember | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<'overview' | 'positions' | 'members' | 'activity' | 'alerts'>(
    () => {
      const t = searchParams?.get('tab') ?? null;
      if (
        t === 'overview' ||
        t === 'positions' ||
        t === 'members' ||
        t === 'activity' ||
        t === 'alerts'
      ) {
        return t;
      }
      return 'overview';
    },
  );
  const [groupStats, setGroupStats] = useState<GroupStats | null>(null);
  const [statsFetchedAt, setStatsFetchedAt] = useState<number | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState<unknown>(null);
  const [statsRefresh, setStatsRefresh] = useState(0);
  const [statsPeriod, setStatsPeriod] = useState<'1D' | '7D' | '30D'>('30D');
  const [positions, setPositions] = useState<GroupPositionsResponse | null>(null);
  const [expandedCoins, setExpandedCoins] = useState<Set<string>>(new Set());
  const [isLoadingPositions, setIsLoadingPositions] = useState(false);
  const [isLoadingMembers, setIsLoadingMembers] = useState(true);
  const [membersError, setMembersError] = useState<unknown>(null);
  const groupGate = useAuthGate({
    isAuthenticated,
    isLoading: isLoadingGroup,
    error: groupError,
  });
  const membersGate = useAuthGate({
    isAuthenticated,
    isLoading: isLoadingMembers,
    error: membersError,
  });

  const fetchGroup = useCallback(async () => {
    setIsLoadingGroup(true);
    setGroupError(null);
    try {
      setGroup(await getTraderGroup(groupId));
    } catch (err) {
      setGroupError(err);
    } finally {
      setIsLoadingGroup(false);
    }
  }, [groupId]);

  const fetchMembers = useCallback(async () => {
    setIsLoadingMembers(true);
    setMembersError(null);
    try {
      setMembers(await listGroupMembers(groupId));
    } catch (err) {
      setMembersError(err);
    } finally {
      setIsLoadingMembers(false);
    }
  }, [groupId]);

  useEffect(() => {
    async function load() {
      if (!isAuthenticated) {
        setGroup(null);
        setGroupError(null);
        setIsLoadingGroup(false);
        return;
      }
      await fetchGroup();
    }
    load();
  }, [fetchGroup, isAuthenticated]);

  useEffect(() => {
    async function load() {
      if (!isAuthenticated) {
        setMembers([]);
        setMembersError(null);
        setIsLoadingMembers(false);
        return;
      }
      await fetchMembers();
    }
    load();
  }, [fetchMembers, isAuthenticated]);

  useEffect(() => {
    async function loadStats() {
      if (!isAuthenticated) {
        setGroupStats(null);
        setStatsError(null);
        return;
      }
      setIsLoadingStats(true);
      setStatsError(null);
      try {
        const s = await getGroupStats(groupId, statsPeriod);
        setGroupStats(s);
        setStatsFetchedAt(Date.now());
      } catch (err) {
        setGroupStats(null);
        setStatsError(err);
      } finally {
        setIsLoadingStats(false);
      }
    }
    loadStats();
  }, [groupId, isAuthenticated, statsPeriod, statsRefresh]);

  useEffect(() => {
    async function loadPositions() {
      if (!isAuthenticated) {
        setPositions(null);
        return;
      }
      setIsLoadingPositions(true);
      try {
        setPositions(await getGroupPositions(groupId));
      } catch {
        setPositions(null);
      } finally {
        setIsLoadingPositions(false);
      }
    }
    loadPositions();
  }, [groupId, isAuthenticated]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return members;
    return members.filter((m) =>
      [m.wallet_address, m.display_name, m.note]
        .filter(Boolean)
        .some((v) => (v as string).toLowerCase().includes(needle)),
    );
  }, [members, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(currentPage, totalPages);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const groupErrorMessage =
    groupError instanceof ApiError
      ? groupError.status === 403
        ? t('forbidden')
        : groupError.status === 404
          ? t('notFound')
          : te(mapErrorCode(groupError.code), { defaultValue: te('errors.unknown') })
      : typeof groupError === 'string'
        ? groupError
        : t('unknownError');

  const membersErrorMessage =
    membersError instanceof ApiError
      ? te(mapErrorCode(membersError.code), { defaultValue: te('errors.unknown') })
      : typeof membersError === 'string'
        ? membersError
        : t('unknownError');

  async function handleToggleNotify(next: boolean) {
    if (!group) return;
    if (!telegramStatus.data?.connected) return;
    try {
      const updated = await updateGroup.mutateAsync({
        id: group.id,
        patch: { notify_enabled: next },
      });
      setGroup(updated);
    } catch {
      // Update mutation surfaces the API error as a toast.
    }
  }

  async function handleRemove(member: TraderMember) {
    if (!useAuthStore.getState().requireAuth()) return;
    try {
      await removeGroupMembers(groupId, [
        { venue: member.venue, wallet_address: member.wallet_address },
      ]);
      fetchMembers();
      fetchGroup();
    } catch (err) {
      setMembersError(err);
    }
  }

  async function toggleMemberNotify(member: TraderMember, next: boolean) {
    try {
      await toggleNotify.mutateAsync({
        venue: member.venue,
        address: member.wallet_address,
        notifyEnabled: next,
      });
      setMembers((prev) =>
        prev.map((m) =>
          m.venue === member.venue && m.wallet_address === member.wallet_address
            ? { ...m, notify_enabled: next }
            : m,
        ),
      );
    } catch {
      // Toggle mutation surfaces the API error as a toast.
    }
  }

  function startEdit(member: TraderMember) {
    setEditingKey(`${member.venue}:${member.wallet_address}`);
    setEditNote(member.note ?? '');
    setMembersError(null);
  }

  function cancelEdit() {
    setEditingKey(null);
    setEditNote('');
  }

  async function saveEdit(member: TraderMember) {
    if (!useAuthStore.getState().requireAuth()) return;
    setIsSavingEdit(true);
    try {
      await updateGroupMembers(groupId, [
        {
          venue: member.venue,
          wallet_address: member.wallet_address,
          note: editNote.trim(),
        },
      ]);
      cancelEdit();
      fetchMembers();
    } catch (err) {
      setMembersError(err);
    } finally {
      setIsSavingEdit(false);
    }
  }

  if (isLoadingGroup) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (groupGate === 'expired') {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <div className="border-warning/30 bg-warning-subtle text-warning rounded-md border p-3 text-sm">
          {t('sessionExpired')}{' '}
          <Button variant="link" size="sm" onClick={() => setConnectModalOpen(true)}>
            {tc('reconnect')}
          </Button>
        </div>
      </div>
    );
  }

  if (groupGate === 'unauthenticated') {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <div className="text-muted-foreground py-12 text-center">
          <p>{t('authRequired')}</p>
          <div className="mt-4 inline-flex">
            <ConnectWalletButton />
          </div>
        </div>
      </div>
    );
  }

  if (groupError || !group) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
          {groupError ? groupErrorMessage : t('notFound')}{' '}
          <Button variant="link" size="sm" onClick={fetchGroup}>
            {t('retry')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-bold tracking-tight">{group.name}</h1>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
                  STATUS_TONE[groupStats?.data_status ?? ''] ?? 'bg-muted text-muted-foreground',
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                {groupStats ? t(STATUS_LABEL[groupStats.data_status]) : NULL_DISPLAY}
              </span>
            </div>
            <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span>
                {t('walletCount')}: {group.member_count}
              </span>
              {group.description ? (
                <span className="min-w-0 truncate">· {group.description}</span>
              ) : null}
              {groupStats?.as_of ? (
                <span>
                  ·{' '}
                  {t('updatedAgo', {
                    minutes: Math.max(
                      0,
                      Math.round(
                        ((statsFetchedAt ?? 0) - Date.parse(groupStats.as_of ?? '')) / 60000,
                      ),
                    ),
                  })}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="bg-surface border-border-subtle flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs">
              <input
                type="checkbox"
                role="switch"
                aria-label={t('receiveNotifications')}
                aria-checked={group?.notify_enabled ?? false}
                checked={group?.notify_enabled ?? false}
                disabled={!telegramStatus.data?.connected}
                onChange={(e) => handleToggleNotify(e.target.checked)}
              />
              <span>{t('receiveNotifications')}</span>
            </label>
            {!telegramStatus.data?.connected && (
              <span className="text-muted-foreground hidden text-xs sm:inline">
                {t('telegramNotConnectedHint')}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatsRefresh((n) => n + 1)}
              aria-label={t('refresh')}
            >
              <RefreshCwIcon className="h-4 w-4" />
              <span className="hidden sm:inline">{t('refresh')}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(true)}>
              <PencilIcon className="mr-2 h-4 w-4" />
              {t('edit')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2Icon className="mr-2 h-4 w-4" />
              {t('delete')}
            </Button>
          </div>
        </div>
      </header>

      <div
        className="border-border-subtle flex [scrollbar-width:none] gap-1 overflow-x-auto border-b [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label={t('detail')}
      >
        {TABS.map((id) => {
          const active = tab === id;
          const count = id === 'members' ? group.member_count : null;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(id);
                router.replace(`/groups/${groupId}?tab=${id}`);
              }}
              className={cn(
                'relative -mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
                active
                  ? 'border-primary text-foreground'
                  : 'text-muted-foreground hover:text-foreground border-transparent',
              )}
            >
              {t(id)}
              {count != null && count > 0 ? (
                <span className="bg-muted text-muted-foreground ml-1.5 rounded-full px-1.5 text-[11px] tabular-nums">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="border-input bg-background inline-flex overflow-hidden rounded-lg border">
              {RANGES.map((period) => {
                const active = statsPeriod === period;
                return (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatsPeriod(period)}
                    className={cn(
                      'px-2.5 py-1 text-xs font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    {t(period === '1D' ? 'range1D' : period === '7D' ? 'range7D' : 'range30D')}
                  </button>
                );
              })}
            </div>
            <div className="text-muted-foreground flex items-center gap-2 text-xs">
              {groupStats ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium',
                    STATUS_TONE[groupStats.data_status] ?? 'bg-muted text-muted-foreground',
                  )}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                  {t(STATUS_LABEL[groupStats.data_status])}
                </span>
              ) : null}
              {groupStats?.as_of ? (
                <span>
                  {t('asOf')}: {groupStats.as_of}
                </span>
              ) : null}
            </div>
          </div>

          <GroupKpiStrip
            stats={groupStats}
            isLoading={isLoadingStats}
            error={statsError}
            onRetry={() => setStatsRefresh((n) => n + 1)}
          />

          <GroupPerformanceChart groupId={groupId} period={statsPeriod} />

          <div className="grid min-w-0 gap-4 lg:grid-cols-3">
            <SectionPanel title={t('exposure')} className="lg:col-span-2">
              <GroupExposure groupId={groupId} period={statsPeriod} />
            </SectionPanel>
            <GroupDetailSidebar
              stats={groupStats}
              isLoading={isLoadingStats}
              error={statsError}
              onRetry={() => setStatsRefresh((n) => n + 1)}
            />
          </div>
        </div>
      )}

      {tab === 'positions' && (
        <SectionPanel title={t('positions')} bodyClassName="flex flex-col gap-3">
          {isLoadingPositions ? (
            <Skeleton className="h-24 w-full" />
          ) : positions && positions.positions.length > 0 ? (
            <>
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <span>
                  {t('openPositions')}:{' '}
                  <span className="text-foreground font-semibold tabular-nums">
                    {positions.totals.open_positions}
                  </span>
                </span>
                <span>
                  {t('grossNtl')}:{' '}
                  <span className="text-foreground font-semibold tabular-nums">
                    {formatUsd(positions.totals.gross_ntl) ?? NULL_DISPLAY}
                  </span>
                </span>
                <span>
                  {t('netExposure')}:{' '}
                  <span className="text-foreground font-semibold tabular-nums">
                    {formatUsd(positions.totals.net_ntl) ?? NULL_DISPLAY}
                  </span>
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-2">{t('coin')}</th>
                      <th className="p-2 text-right">{t('longExposure')}</th>
                      <th className="p-2 text-right">{t('shortExposure')}</th>
                      <th className="p-2 text-right">{t('netExposure')}</th>
                      <th className="p-2 text-right">{t('grossNtl')}</th>
                      <th className="p-2 text-right">{t('unrealizedPnl')}</th>
                      <th className="p-2 text-right">{t('walletCount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.positions.map((p) => {
                      const expanded = expandedCoins.has(p.coin);
                      return (
                        <>
                          <tr
                            key={p.coin}
                            className="hover:bg-muted/40 cursor-pointer border-b last:border-0"
                            onClick={() =>
                              setExpandedCoins((prev) => {
                                const next = new Set(prev);
                                if (next.has(p.coin)) next.delete(p.coin);
                                else next.add(p.coin);
                                return next;
                              })
                            }
                          >
                            <td className="p-2 font-medium">{p.coin}</td>
                            <td className="p-2 text-right tabular-nums">
                              {formatUsd(p.long_ntl) ?? NULL_DISPLAY}
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {formatUsd(p.short_ntl) ?? NULL_DISPLAY}
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {formatUsd(p.net_ntl) ?? NULL_DISPLAY}
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {formatUsd(p.gross_ntl) ?? NULL_DISPLAY}
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {formatSignedUsd(p.unrealized_pnl)}
                            </td>
                            <td className="p-2 text-right tabular-nums">{p.wallet_count}</td>
                          </tr>
                          {expanded ? (
                            <tr key={`${p.coin}-wallets`} className="bg-muted/20">
                              <td colSpan={7} className="p-2">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="border-b text-left">
                                      <th className="p-1">{t('walletsList')}</th>
                                      <th className="p-1">Side</th>
                                      <th className="p-1 text-right">Size</th>
                                      <th className="p-1 text-right">{t('entryPrice')}</th>
                                      <th className="p-1 text-right">{t('markPrice')}</th>
                                      <th className="p-1 text-right">{t('leverage')}</th>
                                      <th className="p-1 text-right">{t('liquidationPrice')}</th>
                                      <th className="p-1 text-right">
                                        {t('distanceToLiquidation')}
                                      </th>
                                      <th className="p-1 text-right">{t('size')}</th>
                                      <th className="p-1 text-right">{t('unrealizedPnl')}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {p.wallets.map((w, idx) => (
                                      <tr
                                        key={`${w.wallet_address}-${idx}`}
                                        className="border-b last:border-0"
                                      >
                                        <td className="p-1">
                                          <Link
                                            href={`/traders/${w.wallet_address}`}
                                            className="hover:underline"
                                          >
                                            {w.wallet_address.slice(0, 6)}...
                                            {w.wallet_address.slice(-4)}
                                          </Link>
                                        </td>
                                        <td className="p-1">
                                          <span>{w.side}</span>
                                          {w.distance_to_liquidation_pct != null &&
                                          w.distance_to_liquidation_pct <= 10 ? (
                                            <span
                                              className={
                                                w.distance_to_liquidation_pct <= 5
                                                  ? 'bg-destructive/10 text-destructive ml-1 rounded px-1'
                                                  : 'bg-warning/10 text-warning ml-1 rounded px-1'
                                              }
                                            >
                                              {w.distance_to_liquidation_pct.toFixed(2)}%
                                            </span>
                                          ) : null}
                                        </td>
                                        <td className="p-1 text-right tabular-nums">{w.size}</td>
                                        <td className="p-1 text-right tabular-nums">
                                          {formatUsd(w.entry_price) ?? NULL_DISPLAY}
                                        </td>
                                        <td className="p-1 text-right tabular-nums">
                                          {formatUsd(w.mark_price) ?? NULL_DISPLAY}
                                        </td>
                                        <td className="p-1 text-right tabular-nums">
                                          {w.leverage ?? NULL_DISPLAY}
                                        </td>
                                        <td className="p-1 text-right tabular-nums">
                                          {formatUsd(w.liquidation_price) ?? NULL_DISPLAY}
                                        </td>
                                        <td className="p-1 text-right tabular-nums">
                                          {w.distance_to_liquidation_pct != null
                                            ? `${w.distance_to_liquidation_pct.toFixed(2)}%`
                                            : NULL_DISPLAY}
                                        </td>
                                        <td className="p-1 text-right tabular-nums">
                                          {formatUsd(w.position_value) ?? NULL_DISPLAY}
                                        </td>
                                        <td className="p-1 text-right tabular-nums">
                                          {formatSignedUsd(w.unrealized_pnl)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          ) : null}
                        </>
                      );
                    })}
                    <tr className="bg-muted/30 border-t font-medium">
                      <td className="p-2">{t('totalNotional')}</td>
                      <td className="p-2 text-right tabular-nums">
                        {formatUsd(positions.totals.long_ntl) ?? NULL_DISPLAY}
                      </td>
                      <td className="p-2 text-right tabular-nums">
                        {formatUsd(positions.totals.short_ntl) ?? NULL_DISPLAY}
                      </td>
                      <td className="p-2 text-right tabular-nums">
                        {formatUsd(positions.totals.net_ntl) ?? NULL_DISPLAY}
                      </td>
                      <td className="p-2 text-right tabular-nums">
                        {formatUsd(positions.totals.gross_ntl) ?? NULL_DISPLAY}
                      </td>
                      <td className="p-2 text-right tabular-nums">{NULL_DISPLAY}</td>
                      <td className="p-2 text-right tabular-nums">
                        {positions.totals.open_positions}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="text-muted-foreground py-8 text-center text-sm">
              {t('noOpenPositions')}
            </div>
          )}
        </SectionPanel>
      )}

      {tab === 'members' && (
        <SectionPanel title={t('members')} bodyClassName="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={t('searchPlaceholder')}
              className="w-56"
            />
            <Link href={`/traders?group=${group.id}`}>
              <Button variant="outline" size="sm">
                <RadarIcon className="mr-2 h-4 w-4" />
                {t('scanMore')}
              </Button>
            </Link>
          </div>

          {membersError ? (
            membersGate === 'expired' ? (
              <div className="border-warning/30 bg-warning-subtle text-warning rounded-md border p-3 text-sm">
                {t('sessionExpired')}{' '}
                <Button variant="link" size="sm" onClick={() => setConnectModalOpen(true)}>
                  {tc('reconnect')}
                </Button>
              </div>
            ) : (
              <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
                {membersErrorMessage}{' '}
                <Button variant="link" size="sm" onClick={fetchMembers}>
                  {t('retry')}
                </Button>
              </div>
            )
          ) : null}

          {isLoadingMembers && members.length === 0 ? (
            <div className="flex flex-col gap-2" role="status" aria-label={t('loading')}>
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : visible.length === 0 && !membersError ? (
            <div className="text-muted-foreground py-8 text-center text-sm">{t('noMembers')}</div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-2">{t('member')}</th>
                      <th className="p-2">{t('venue')}</th>
                      <th className="p-2">{t('note')}</th>
                      <th className="p-2">{tt('colRoi')}</th>
                      <th className="p-2">{tt('colPnl')}</th>
                      <th className="p-2">{tt('colWinRate')}</th>
                      <th className="p-2">{tt('colProfitFactor')}</th>
                      <th className="p-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((m) => {
                      const key = `${m.venue}:${m.wallet_address}`;
                      const isEditing = editingKey === key;
                      return (
                        <tr key={key} className="border-b last:border-0">
                          <td className="p-2">
                            {m.display_name && <div className="font-medium">{m.display_name}</div>}
                            <CopyAddress address={m.wallet_address} />
                          </td>
                          <td className="p-2">{m.venue}</td>
                          <td className="text-muted-foreground p-2">
                            {isEditing ? (
                              <div
                                className="flex flex-col gap-1"
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') cancelEdit();
                                }}
                              >
                                <Input
                                  aria-label={`${t('note')} ${m.wallet_address}`}
                                  value={editNote}
                                  maxLength={500}
                                  placeholder={t('note')}
                                  className="h-8"
                                  disabled={isSavingEdit}
                                  onChange={(e) => setEditNote(e.target.value)}
                                />
                              </div>
                            ) : (
                              <div>{m.note ?? '—'}</div>
                            )}
                          </td>
                          <td className="p-2">
                            {formatSignedPercent(m.metrics?.roi) ?? NULL_DISPLAY}
                          </td>
                          <td className="p-2">
                            {m.metrics?.pnl === null || m.metrics?.pnl === undefined
                              ? NULL_DISPLAY
                              : `${m.metrics.pnl > 0 ? '+' : ''}${formatUsd(m.metrics.pnl)}`}
                          </td>
                          <td className="p-2">
                            {formatPercent(m.metrics?.win_rate) ?? NULL_DISPLAY}
                          </td>
                          <td className="p-2">
                            {formatDecimal(m.metrics?.profit_factor) ?? NULL_DISPLAY}
                          </td>
                          <td className="p-2 text-right">
                            {isEditing ? (
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={t('save')}
                                  disabled={isSavingEdit}
                                  onClick={() => saveEdit(m)}
                                >
                                  <CheckIcon className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={t('cancel')}
                                  disabled={isSavingEdit}
                                  onClick={cancelEdit}
                                >
                                  <XIcon className="h-4 w-4" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={`${t('editMember')} ${m.wallet_address}`}
                                  onClick={() => startEdit(m)}
                                >
                                  <PencilIcon className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={
                                    m.notify_enabled
                                      ? 'Mute Telegram alerts'
                                      : 'Enable Telegram alerts'
                                  }
                                  title={
                                    m.notify_enabled ? 'Telegram alerts on' : 'Telegram alerts off'
                                  }
                                  onClick={() => toggleMemberNotify(m, !m.notify_enabled)}
                                >
                                  {m.notify_enabled ? (
                                    <BellIcon className="h-4 w-4" />
                                  ) : (
                                    <BellOffIcon className="h-4 w-4" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={t('addToGroupTitle')}
                                  title={t('addToGroupTitle')}
                                  onClick={() => setAddTarget(m)}
                                >
                                  <FolderPlusIcon className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={t('removeMember')}
                                  onClick={() => handleRemove(m)}
                                >
                                  <Trash2Icon className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                disabled={isLoadingMembers}
              />
            </>
          )}
        </SectionPanel>
      )}

      {tab === 'activity' && <GroupActivityTimeline groupId={groupId} />}

      {tab === 'alerts' && <GroupAlertsPanel groupId={groupId} />}

      <GroupForm open={formOpen} onOpenChange={setFormOpen} group={group} onSuccess={setGroup} />
      <DeleteGroupDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        group={group}
        onSuccess={() => router.push('/groups')}
      />
      <AddToTraderGroupModal
        open={addTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAddTarget(null);
        }}
        members={
          addTarget ? [{ venue: addTarget.venue, wallet_address: addTarget.wallet_address }] : []
        }
        onSuccess={() => setAddTarget(null)}
      />
    </div>
  );
}
