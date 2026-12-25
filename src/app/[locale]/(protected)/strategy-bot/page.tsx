'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Loader2Icon, RefreshCwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PairSearch } from '@/components/shared/strategy-bot/pair-search';
import { cn } from 'cn';
import { useMarketKlines, useMarketPairs, useMarketVenues } from '@/hooks/use-market-chart';
import { DEFAULT_VENUE_SYMBOLS, MARKET_TIMEFRAMES } from '@/lib/market-data';
import type { MarketPair } from '@/lib/market-search';
import { MarketClientError } from '@/services/market';
import type { MarketTimeframe } from '@/types/market';

const PriceChart = dynamic(
  () => import('@/components/shared/strategy-bot/price-chart').then((mod) => mod.PriceChart),
  {
    ssr: false,
    loading: () => (
      <div className="text-muted-foreground flex h-full items-center justify-center">
        <Loader2Icon className="size-5 animate-spin" aria-hidden="true" />
      </div>
    ),
  },
);

export default function StrategyBotPage() {
  const t = useTranslations('strategyBot');
  const [selectedPair, setSelectedPair] = useState<MarketPair | null>(null);
  const [timeframe, setTimeframe] = useState<MarketTimeframe>('1h');

  const venuesQ = useMarketVenues();
  const venues = useMemo(() => venuesQ.data ?? [], [venuesQ.data]);
  const pairsQ = useMarketPairs(venues);
  const pairs = pairsQ.pairs;

  const selected = useMemo(() => {
    if (pairs.length === 0) return null;
    if (
      selectedPair &&
      pairs.some(
        (pair) => pair.venueCode === selectedPair.venueCode && pair.symbol === selectedPair.symbol,
      )
    ) {
      return selectedPair;
    }
    for (const code of ['binance', 'hyperliquid', 'extended']) {
      const preferredSymbol = DEFAULT_VENUE_SYMBOLS[code];
      const found = pairs.find(
        (pair) => pair.venueCode === code && pair.symbol === preferredSymbol,
      );
      if (found) return found;
    }
    return pairs[0];
  }, [pairs, selectedPair]);

  const klinesQ = useMarketKlines(selected?.venueCode ?? '', selected?.symbol ?? '', timeframe, {
    enabled: Boolean(selected),
  });
  const candles = klinesQ.data ?? [];

  function handleRefresh() {
    if (selected) void klinesQ.refetch();
  }

  const klinesErrorCode = klinesQ.error instanceof MarketClientError ? klinesQ.error.code : null;

  let chartBody: React.ReactNode;
  if (!venues.length && venuesQ.isLoading) {
    chartBody = (
      <div
        className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm"
        role="status"
      >
        <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
        {t('workspaceLoading')}
      </div>
    );
  } else if (venuesQ.error) {
    chartBody = (
      <div
        className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-sm"
        role="alert"
      >
        <span className="text-danger">{t('workspaceVenuesError')}</span>
        <Button variant="outline" size="sm" onClick={() => void venuesQ.refetch()}>
          {t('retry')}
        </Button>
      </div>
    );
  } else if (venues.length === 0) {
    chartBody = (
      <div className="text-muted-foreground flex h-full items-center justify-center px-4 text-center text-sm">
        {t('workspaceVenuesEmpty')}
      </div>
    );
  } else if (pairs.length === 0 && pairsQ.isLoading) {
    chartBody = (
      <div
        className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm"
        role="status"
      >
        <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
        {t('workspaceSearchLoading')}
      </div>
    );
  } else if (pairs.length === 0 && pairsQ.allFailed) {
    chartBody = (
      <div
        className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-sm"
        role="alert"
      >
        <span className="text-danger">{t('workspacePairsError')}</span>
        <Button variant="outline" size="sm" onClick={pairsQ.refetch}>
          {t('retry')}
        </Button>
      </div>
    );
  } else if (!selected) {
    chartBody = (
      <div className="text-muted-foreground flex h-full items-center justify-center px-4 text-center text-sm">
        {t('workspacePairsEmpty')}
      </div>
    );
  } else if (klinesQ.error) {
    chartBody = (
      <div
        className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-sm"
        role="alert"
      >
        <span className="text-danger">
          {klinesErrorCode === 'unsupported_venue'
            ? t('workspaceVenueUnsupported')
            : t('workspaceKlinesError')}
        </span>
        <Button variant="outline" size="sm" onClick={() => void klinesQ.refetch()}>
          {t('retry')}
        </Button>
      </div>
    );
  } else if (klinesQ.isLoading) {
    chartBody = (
      <div
        className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm"
        role="status"
      >
        <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
        {t('workspaceLoading')}
      </div>
    );
  } else if (candles.length === 0) {
    chartBody = (
      <div className="text-muted-foreground flex h-full items-center justify-center px-4 text-center text-sm">
        {t('workspaceKlinesEmpty')}
      </div>
    );
  } else {
    chartBody = <PriceChart candles={candles} />;
  }

  return (
    <div className="grid grid-cols-1 gap-3 lg:h-[calc(100dvh-4rem-3rem)] lg:min-h-[520px] lg:grid-cols-4 lg:grid-rows-[minmax(0,3fr)_minmax(0,2fr)]">
      <h1 className="sr-only">{t('workspaceTitle')}</h1>

      <section className="bg-surface border-border-subtle flex h-[420px] min-h-0 flex-col overflow-hidden rounded-xl border sm:h-[480px] lg:col-span-3 lg:h-auto">
        <div className="border-border-subtle flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <PairSearch
            value={selected}
            pairs={pairs}
            loading={pairsQ.isLoading && pairs.length === 0}
            onSelect={setSelectedPair}
            ariaLabel={t('workspaceSearchLabel')}
            placeholder={t('workspaceSearchPlaceholder')}
            loadingText={t('workspaceSearchLoading')}
            emptyText={t('workspaceSearchEmpty')}
            className="w-64 sm:w-72"
          />

          <div
            className="flex items-center gap-1"
            role="group"
            aria-label={t('workspaceTimeframe')}
          >
            {MARKET_TIMEFRAMES.map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={item === timeframe ? 'default' : 'ghost'}
                aria-pressed={item === timeframe}
                onClick={() => setTimeframe(item)}
              >
                {item}
              </Button>
            ))}
          </div>

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="ml-auto"
            aria-label={t('workspaceRefresh')}
            title={t('workspaceRefresh')}
            onClick={handleRefresh}
            disabled={!selected || klinesQ.isFetching}
          >
            <RefreshCwIcon
              className={cn('size-4', klinesQ.isFetching && 'animate-spin')}
              aria-hidden="true"
            />
          </Button>
        </div>

        <div className="relative min-h-0 flex-1 px-2 pt-2 pb-1">{chartBody}</div>
      </section>

      <aside className="bg-surface border-border-subtle flex h-40 min-h-0 flex-col overflow-hidden rounded-xl border lg:col-span-1 lg:h-auto">
        <div className="border-border-subtle border-b px-3 py-2">
          <h2 className="text-text-secondary text-xs font-semibold">{t('workspaceConfigTitle')}</h2>
        </div>
        <div className="min-h-0 flex-1" />
      </aside>

      <section
        aria-hidden="true"
        className="bg-surface border-border-subtle hidden min-h-0 rounded-xl border lg:col-span-3 lg:block"
      />
      <aside
        aria-hidden="true"
        className="bg-surface border-border-subtle hidden min-h-0 rounded-xl border lg:col-span-1 lg:block"
      />
    </div>
  );
}
