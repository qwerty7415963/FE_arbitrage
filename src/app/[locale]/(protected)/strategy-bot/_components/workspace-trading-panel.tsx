'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';

type TabId =
  | 'positions'
  | 'openOrders'
  | 'orderHistory'
  | 'tradeHistory'
  | 'transactionHistory'
  | 'positionHistory';

interface TabDef {
  id: TabId;
  labelKey: string;
  emptyKey: string;
  columns: { key: string; align: 'left' | 'right' }[];
  count?: boolean;
}

const TABS: TabDef[] = [
  {
    id: 'positions',
    labelKey: 'workspaceTabPositions',
    emptyKey: 'workspaceEmptyPositions',
    count: true,
    columns: [
      { key: 'workspaceColSymbol', align: 'left' },
      { key: 'workspaceColSize', align: 'right' },
      { key: 'workspaceColEntryPrice', align: 'right' },
      { key: 'workspaceColBreakEvenPrice', align: 'right' },
      { key: 'workspaceColMarkPrice', align: 'right' },
      { key: 'workspaceColLiqPrice', align: 'right' },
      { key: 'workspaceColMarginRatio', align: 'right' },
      { key: 'workspaceColUnrealizedPnl', align: 'right' },
    ],
  },
  {
    id: 'openOrders',
    labelKey: 'workspaceTabOpenOrders',
    emptyKey: 'workspaceEmptyOpenOrders',
    count: true,
    columns: [
      { key: 'workspaceColSymbol', align: 'left' },
      { key: 'workspaceColType', align: 'left' },
      { key: 'workspaceColSide', align: 'left' },
      { key: 'workspaceColPrice', align: 'right' },
      { key: 'workspaceColSize', align: 'right' },
      { key: 'workspaceColFilled', align: 'right' },
      { key: 'workspaceColStatus', align: 'left' },
      { key: 'workspaceColTime', align: 'left' },
    ],
  },
  {
    id: 'orderHistory',
    labelKey: 'workspaceTabOrderHistory',
    emptyKey: 'workspaceEmptyOrderHistory',
    columns: [
      { key: 'workspaceColSymbol', align: 'left' },
      { key: 'workspaceColType', align: 'left' },
      { key: 'workspaceColSide', align: 'left' },
      { key: 'workspaceColPrice', align: 'right' },
      { key: 'workspaceColSize', align: 'right' },
      { key: 'workspaceColFilled', align: 'right' },
      { key: 'workspaceColStatus', align: 'left' },
      { key: 'workspaceColTime', align: 'left' },
    ],
  },
  {
    id: 'tradeHistory',
    labelKey: 'workspaceTabTradeHistory',
    emptyKey: 'workspaceEmptyTradeHistory',
    columns: [
      { key: 'workspaceColSymbol', align: 'left' },
      { key: 'workspaceColSide', align: 'left' },
      { key: 'workspaceColPrice', align: 'right' },
      { key: 'workspaceColSize', align: 'right' },
      { key: 'workspaceColFee', align: 'right' },
      { key: 'workspaceColRealizedPnl', align: 'right' },
      { key: 'workspaceColTime', align: 'left' },
    ],
  },
  {
    id: 'transactionHistory',
    labelKey: 'workspaceTabTransactionHistory',
    emptyKey: 'workspaceEmptyTransactionHistory',
    columns: [
      { key: 'workspaceColTime', align: 'left' },
      { key: 'workspaceColType', align: 'left' },
      { key: 'workspaceColAsset', align: 'left' },
      { key: 'workspaceColAmount', align: 'right' },
      { key: 'workspaceColBalance', align: 'right' },
      { key: 'workspaceColStatus', align: 'left' },
    ],
  },
  {
    id: 'positionHistory',
    labelKey: 'workspaceTabPositionHistory',
    emptyKey: 'workspaceEmptyPositionHistory',
    columns: [
      { key: 'workspaceColSymbol', align: 'left' },
      { key: 'workspaceColSide', align: 'left' },
      { key: 'workspaceColSize', align: 'right' },
      { key: 'workspaceColEntryPrice', align: 'right' },
      { key: 'workspaceColExitPrice', align: 'right' },
      { key: 'workspaceColRealizedPnl', align: 'right' },
      { key: 'workspaceColOpened', align: 'left' },
      { key: 'workspaceColClosed', align: 'left' },
    ],
  },
];

export function WorkspaceTradingPanel() {
  const t = useTranslations('strategyBot');
  const [activeId, setActiveId] = useState<TabId>('positions');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    setActiveId(TABS[next].id);
    const el = document.getElementById(`workspace-trading-tab-${TABS[next].id}`);
    el?.focus();
  };

  const active = TABS.find((tab) => tab.id === activeId)!;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 px-2 pt-2">
        <div
          role="tablist"
          aria-label={t('workspaceTradingTabsLabel')}
          className="flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden"
        >
          {TABS.map((tab, index) => {
            const isActive = tab.id === activeId;
            const label = t(tab.labelKey);
            const display = tab.count ? `${label} (0)` : label;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`workspace-trading-tab-${tab.id}`}
                aria-controls={`workspace-trading-panel-${tab.id}`}
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveId(tab.id)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                className={cn(
                  'focus-visible:ring-focus-ring inline-flex shrink-0 items-center rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none',
                  isActive
                    ? 'bg-surface-tertiary text-text-primary'
                    : 'text-text-muted hover:bg-interactive-hover hover:text-text-primary',
                )}
              >
                {display}
              </button>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 pl-2">
          <span title={t('workspacePanelComingSoon')}>
            <Button variant="default" size="sm" disabled>
              {t('workspacePanelPaperTrade')}
            </Button>
          </span>
          <span title={t('workspacePanelComingSoon')}>
            <Button variant="outline" size="sm" disabled>
              {t('workspacePanelBot')}
            </Button>
          </span>
        </div>
      </div>
      <div
        role="tabpanel"
        id={`workspace-trading-panel-${active.id}`}
        aria-labelledby={`workspace-trading-tab-${active.id}`}
        className="min-h-0 flex-1 overflow-auto"
      >
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-surface sticky top-0 z-10">
              {active.columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'text-text-muted px-3 py-2 font-medium whitespace-nowrap',
                    col.align === 'left' ? 'text-left' : 'text-right',
                  )}
                >
                  {t(col.key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td
                colSpan={active.columns.length}
                className="text-text-muted px-3 py-8 text-center text-sm"
              >
                {t(active.emptyKey)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
