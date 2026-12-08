'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { useWalletTab } from '@/hooks/use-wallet-tab';
import { useTraderPositions } from '@/hooks/use-trader-positions';
import {
  DEFAULT_POSITION_DIR,
  DEFAULT_POSITION_SORT,
  WALLET_TABS,
  type PositionSnapshot,
  type PositionSortKey,
  type SortDirection,
  type TraderPeriod,
  type WalletTabId,
} from '@/types/trader';
import { PositionsSection } from './positions-section';
import { BalancesSection } from './balances-section';
import { OrdersSection } from './orders-section';
import { FillsSection } from './fills-section';
import { TradesSection } from './trades-section';
import { TransfersSection } from './transfers-section';
import { PerformanceSection } from './performance-section';
import { PlaceholderTab } from './placeholder-tab';

export interface WalletTabsProps {
  walletAddress: string;
  period: TraderPeriod;
  venue?: string;
  onPeriodChange: (p: TraderPeriod) => void;
  onPositionsSnapshot?: (snapshot: PositionSnapshot | null) => void;
}

const TAB_LABEL_KEYS: Record<WalletTabId, string> = {
  positions: 'tabPositions',
  balances: 'tabBalances',
  predictions: 'tabPredictions',
  orders: 'tabOrders',
  fills: 'tabFills',
  trades: 'tabTrades',
  swap: 'tabSwap',
  transfers: 'tabTransfers',
  performance: 'tabPerformance',
};

export function WalletTabs({
  walletAddress,
  period,
  venue,
  onPeriodChange,
  onPositionsSnapshot,
}: WalletTabsProps) {
  const t = useTranslations('traders');
  const { tab, setTab } = useWalletTab();
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const [positionSort, setPositionSort] = useState<PositionSortKey>(DEFAULT_POSITION_SORT);
  const [positionDir, setPositionDir] = useState<SortDirection>(DEFAULT_POSITION_DIR);

  const positions = useTraderPositions(walletAddress, {
    sort: positionSort,
    dir: positionDir,
    enabled: tab === 'positions',
    ...(venue ? { venue } : {}),
  });

  useEffect(() => {
    onPositionsSnapshot?.(positions.snapshot);
  }, [positions.snapshot, onPositionsSnapshot]);

  function handlePositionSort(next: PositionSortKey) {
    if (next === positionSort) {
      setPositionDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setPositionSort(next);
      setPositionDir('asc');
    }
  }

  return (
    <div id="wallet-tabs" className="flex scroll-mt-4 flex-col gap-3">
      <div
        ref={tablistRef}
        className="bg-surface border-border-subtle flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-xl border p-1.5 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label={t('walletTabs')}
      >
        {WALLET_TABS.map((tabId) => {
          const active = tab === tabId;
          const positionsCount =
            tabId === 'positions' ? (positions.snapshot?.positions.length ?? null) : null;
          return (
            <button
              key={tabId}
              type="button"
              ref={
                active
                  ? (el) => {
                      if (!el || !tablistRef.current) return;
                      const parent = tablistRef.current;
                      if (typeof parent.scrollTo !== 'function') return;
                      const left = el.offsetLeft - parent.offsetLeft;
                      parent.scrollTo({ left: Math.max(0, left - 8), behavior: 'smooth' });
                    }
                  : undefined
              }
              role="tab"
              aria-selected={active}
              aria-controls={`wallet-panel-${tabId}`}
              id={`wallet-tab-${tabId}`}
              onClick={() => setTab(tabId)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {t(TAB_LABEL_KEYS[tabId])}
              {positionsCount !== null && (
                <span
                  aria-hidden
                  className={cn(
                    'rounded-full px-1.5 text-[10px] leading-4 font-semibold tabular-nums',
                    active
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {positionsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`wallet-panel-${tab}`} aria-labelledby={`wallet-tab-${tab}`}>
        {tab === 'positions' && (
          <PositionsSection
            snapshot={positions.snapshot}
            isLoading={positions.isLoading}
            error={positions.error}
            onRetry={() => positions.refetch()}
            sort={positionSort}
            dir={positionDir}
            onSortChange={handlePositionSort}
          />
        )}
        {tab === 'balances' && (
          <BalancesSection walletAddress={walletAddress} venue={venue} enabled />
        )}
        {tab === 'predictions' && <PlaceholderTab kind="predictions" />}
        {tab === 'orders' && <OrdersSection walletAddress={walletAddress} venue={venue} enabled />}
        {tab === 'fills' && <FillsSection walletAddress={walletAddress} venue={venue} enabled />}
        {tab === 'trades' && <TradesSection walletAddress={walletAddress} venue={venue} enabled />}
        {tab === 'swap' && <PlaceholderTab kind="swap" />}
        {tab === 'transfers' && (
          <TransfersSection walletAddress={walletAddress} venue={venue} enabled />
        )}
        {tab === 'performance' && (
          <PerformanceSection
            walletAddress={walletAddress}
            venue={venue}
            enabled
            period={period}
            onPeriodChange={onPeriodChange}
          />
        )}
      </div>
    </div>
  );
}
