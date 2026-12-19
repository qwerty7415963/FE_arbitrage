'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/infrastructure/api-client';
import { useAuthStore } from '@/lib/stores/auth';
import { searchTraders } from '@/services/traders';
import { validateTraderSearch } from '@/lib/trader-validation';
import {
  buildTraderSearchParams,
  parseTraderSearchParams,
  saveLastScan,
} from '@/lib/trader-url-state';
import {
  clearMetricFilter,
  clearMetricFilters,
  defaultDraft,
  draftFromQuery,
  draftToQuery,
  type FilterDraft,
  type MetricFilterKey,
} from '@/lib/trader-filter-draft';
import { openInNewTab } from '@/lib/open-new-tab';
import { ScannerPageHeader } from './_components/scanner-page-header';
import { ScannerToolbar } from './_components/scanner-toolbar';
import { ScannerBottomBar } from './_components/scanner-bottom-bar';
import { ScannerFiltersPanel } from './_components/scanner-filters-panel';
import { FilterChips } from './_components/filter-chips';
import { deriveActiveFilters } from './_components/filter-chips';
import { TraderTable } from '@/components/shared/traders/trader-table';
import { useFollowKeys, useFollowMutations } from '@/hooks/use-follows';
import { TraderMobileList } from './_components/trader-mobile-list';
import { AddToTraderGroupModal } from '@/components/shared/traders/add-to-trader-group-modal';
import { FollowGroupDialog } from '@/components/shared/traders/follow-group-dialog';
import { saveSavedSearch } from '@/lib/trader-saved-searches';
import {
  DEFAULT_SORT_BY,
  DEFAULT_SORT_DIRECTION,
  DEFAULT_TRADER_SEARCH_QUERY,
  SCANNER_PAGE_SIZE,
  type MemberInput,
  type PeriodMetrics,
  type TraderPeriod,
  type TraderSearchQuery,
  type TraderSortBy,
} from '@/types/trader';
import { Loader2Icon, PlusIcon } from 'lucide-react';

type SearchError =
  | 'minGreaterThanMax'
  | 'invalidNumber'
  | 'outOfRange'
  | 'invalidInteger'
  | 'invalidDateTime'
  | 'invalidLimit'
  | 'invalidSort'
  | 'invalidPeriod'
  | 'unknownError';

export default function TradersScannerPage() {
  return (
    <Suspense>
      <ScannerContent />
    </Suspense>
  );
}

function ScannerContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const params = useParams<{ locale: string }>();
  const locale = params.locale;
  const groupParam = searchParams.get('group') ?? undefined;
  const t = useTranslations('traders');
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const [form, setForm] = useState<FilterDraft>(() => {
    // The scanner no longer has a group picker: an explicit ?group_id= in a
    // shared link is ignored instead of becoming a ghost filter.
    const { groupId: _initialGroup, ...initialRest } = parseTraderSearchParams(searchParams);
    void _initialGroup;
    return draftFromQuery({ ...DEFAULT_TRADER_SEARCH_QUERY, ...initialRest });
  });
  const [sortBy, setSortBy] = useState<TraderSortBy>(
    () => parseTraderSearchParams(searchParams).sortBy ?? DEFAULT_SORT_BY,
  );
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(
    () => parseTraderSearchParams(searchParams).sortDirection ?? DEFAULT_SORT_DIRECTION,
  );
  const [currentPage, setCurrentPage] = useState<number>(
    () => parseTraderSearchParams(searchParams).page ?? 1,
  );
  const [pageSize, setPageSize] = useState<number>(
    () => parseTraderSearchParams(searchParams).limit ?? SCANNER_PAGE_SIZE,
  );
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [rows, setRows] = useState<PeriodMetrics[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<SearchError | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const followKeys = useFollowKeys();
  const { follow, unfollow } = useFollowMutations();
  const followedSet = new Set((followKeys.data ?? []).map((k) => k.wallet_address.toLowerCase()));
  const aliasByWallet = new Map(
    (followKeys.data ?? [])
      .filter((k) => !!k.alias)
      .map((k) => [k.wallet_address.toLowerCase(), k.alias as string]),
  );
  const displayRows = rows.map((r) => {
    const alias = aliasByWallet.get(r.wallet_address.toLowerCase());
    return alias ? { ...r, display_name: alias } : r;
  });
  const [addOpen, setAddOpen] = useState(false);
  const [addMembers, setAddMembers] = useState<MemberInput[]>([]);
  const [followOpen, setFollowOpen] = useState(false);
  const [followMembers, setFollowMembers] = useState<MemberInput[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const lastRequestRef = useRef<{ query: TraderSearchQuery } | null>(null);
  const lastWrittenUrlRef = useRef<string | null>(null);
  const initialUrlRef = useRef<string | null>(null);

  // Destructure push: the router object identity is not guaranteed stable
  // (unit-test mocks return a fresh object per render), but push itself is
  // a stable function, so callbacks built on it stay stable and the URL-sync
  // effect below does not re-fire spuriously.
  const { push: routerPush } = router;
  const syncUrl = useCallback(
    (query: TraderSearchQuery) => {
      const serialized = buildTraderSearchParams(query).toString();
      lastWrittenUrlRef.current = serialized;
      saveLastScan(serialized);
      // Push (not replace) so each search is a history entry and
      // browser back/forward restores prior searches (FE-025).
      routerPush(`/${locale}/traders${serialized ? `?${serialized}` : ''}`, { scroll: false });
    },
    [routerPush, locale],
  );

  const runSearch = useCallback(
    async function runSearchInner(query: TraderSearchQuery): Promise<void> {
      const invalid = validateTraderSearch(query);
      if (invalid) {
        setError(invalid);
        setCanRetry(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const requestId = ++requestIdRef.current;
      lastRequestRef.current = { query };

      setIsSearching(true);
      setError(null);
      setCanRetry(false);
      try {
        const result = await searchTraders(query, { signal: controller.signal });
        if (requestIdRef.current !== requestId) return;
        const requestedPage = query.page ?? 1;
        const serverPage = result.meta.page ?? requestedPage;
        const serverTotalPages = result.meta.total_pages ?? 1;
        const serverTotal = result.meta.total ?? result.data.length;
        const safeTotalPages = Math.max(1, serverTotalPages);
        // page > totalPages (total > 0): auto-fall to the last page.
        if (serverTotal > 0 && requestedPage > safeTotalPages) {
          const fallbackQuery: TraderSearchQuery = { ...query, page: safeTotalPages };
          setCurrentPage(safeTotalPages);
          setTotalPages(safeTotalPages);
          setTotal(serverTotal);
          syncUrl(fallbackQuery);
          void runSearchInner(fallbackQuery);
          return;
        }
        // Rows REPLACE on every page change, never append.
        setRows(result.data);
        setCurrentPage(serverPage);
        setTotalPages(safeTotalPages);
        setTotal(serverTotal);
        setSelected([]);
        setHasSearched(true);
        setLastUpdated(new Date());
      } catch (err) {
        if (requestIdRef.current !== requestId) return;
        if (err instanceof ApiError && err.code === 'ABORTED') return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('unknownError');
        setCanRetry(true);
      } finally {
        if (requestIdRef.current === requestId) {
          setIsSearching(false);
        }
      }
    },
    [syncUrl],
  );

  const effectiveQuery = useCallback(
    (overrides: Partial<TraderSearchQuery> = {}): TraderSearchQuery => ({
      ...draftToQuery(form),
      sortBy,
      sortDirection,
      limit: pageSize,
      page: currentPage,
      ...overrides,
    }),
    [form, sortBy, sortDirection, currentPage, pageSize],
  );

  const commitDraft = useCallback(
    (nextDraft: FilterDraft) => {
      setForm(nextDraft);
      const query: TraderSearchQuery = {
        ...draftToQuery(nextDraft),
        sortBy,
        sortDirection,
        limit: pageSize,
        page: 1,
      };
      setCurrentPage(1);
      syncUrl(query);
      void runSearch(query);
    },
    [sortBy, sortDirection, pageSize, syncUrl, runSearch],
  );

  const applyDraft = commitDraft;

  const handleRemoveMetricFilter = useCallback(
    (key: MetricFilterKey) => {
      commitDraft(clearMetricFilter(form, key));
    },
    [commitDraft, form],
  );

  const handleResetFilters = useCallback(() => {
    commitDraft(clearMetricFilters(form));
  }, [commitDraft, form]);

  const handleVenueChange = useCallback(
    (venue: string) => {
      const next = { ...form, venue };
      setForm(next);
      const query: TraderSearchQuery = {
        ...draftToQuery(next),
        sortBy,
        sortDirection,
        limit: pageSize,
        page: 1,
      };
      setCurrentPage(1);
      syncUrl(query);
      void runSearch(query);
    },
    [form, sortBy, sortDirection, pageSize, syncUrl, runSearch],
  );

  const handlePeriodChange = useCallback(
    (period: TraderPeriod) => {
      const next = { ...form, period };
      setForm(next);
      const query: TraderSearchQuery = {
        ...draftToQuery(next),
        sortBy,
        sortDirection,
        limit: pageSize,
        page: 1,
      };
      setCurrentPage(1);
      syncUrl(query);
      void runSearch(query);
    },
    [form, sortBy, sortDirection, pageSize, syncUrl, runSearch],
  );

  const handleSortChange = useCallback(
    (column: TraderSortBy) => {
      const nextDirection = column === sortBy && sortDirection === 'desc' ? 'asc' : 'desc';
      setSortBy(column);
      setSortDirection(nextDirection);
      const query = effectiveQuery({ sortBy: column, sortDirection: nextDirection, page: 1 });
      setCurrentPage(1);
      syncUrl(query);
      void runSearch(query);
    },
    [effectiveQuery, sortBy, sortDirection, syncUrl, runSearch],
  );

  const handlePageChange = useCallback(
    (page: number) => {
      const target = Math.min(Math.max(1, Math.trunc(page)), Math.max(1, totalPages));
      if (target === currentPage) return;
      const query = effectiveQuery({ page: target });
      setCurrentPage(target);
      syncUrl(query);
      void runSearch(query);
    },
    [currentPage, totalPages, effectiveQuery, syncUrl, runSearch],
  );

  const handlePageSizeChange = useCallback(
    (size: number) => {
      setPageSize(size);
      setCurrentPage(1);
      const query: TraderSearchQuery = {
        ...draftToQuery(form),
        sortBy,
        sortDirection,
        limit: size,
        page: 1,
      };
      syncUrl(query);
      void runSearch(query);
    },
    [form, sortBy, sortDirection, syncUrl, runSearch],
  );

  const handleSaveFilter = useCallback(
    (name: string) => {
      const currentQuery = lastRequestRef.current?.query ?? effectiveQuery();
      saveSavedSearch(name, currentQuery);
    },
    [effectiveQuery],
  );

  const handleRetry = useCallback(() => {
    const last = lastRequestRef.current;
    if (last) void runSearch(last.query);
  }, [runSearch]);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    requestIdRef.current += 1;
    const nextForm = defaultDraft();
    setForm(nextForm);
    setSortBy(DEFAULT_SORT_BY);
    setSortDirection(DEFAULT_SORT_DIRECTION);
    setCurrentPage(1);
    setSelected([]);
    syncUrl({});
    // Reset returns to the default list instead of a blank page.
    void runSearch({
      ...draftToQuery(nextForm),
      sortBy: DEFAULT_SORT_BY,
      sortDirection: DEFAULT_SORT_DIRECTION,
      limit: pageSize,
      page: 1,
    });
  }, [pageSize, syncUrl, runSearch]);

  const handleApplySavedSearch = useCallback(
    (savedQuery: TraderSearchQuery) => {
      const { cursor: _cursor, page: _page, groupId: _savedGroup, ...rest } = savedQuery;
      void _cursor;
      void _page;
      void _savedGroup;
      const nextForm = draftFromQuery(rest);
      const query = {
        ...draftToQuery(nextForm),
        sortBy: rest.sortBy ?? DEFAULT_SORT_BY,
        sortDirection: rest.sortDirection ?? DEFAULT_SORT_DIRECTION,
        limit: pageSize,
        page: 1,
      };
      setForm(nextForm);
      setSortBy(query.sortBy ?? DEFAULT_SORT_BY);
      setSortDirection(query.sortDirection ?? DEFAULT_SORT_DIRECTION);
      setCurrentPage(1);
      syncUrl(query);
      void runSearch(query);
    },
    [pageSize, syncUrl, runSearch],
  );

  // Restore state on back/forward navigation (FE-025): the URL is the external
  // system here, so this callback syncs it into state when navigation happens.
  const restoreFromParams = useCallback(
    (params: URLSearchParams) => {
      const parsed = parseTraderSearchParams(params);
      const { cursor: _parsedCursor, groupId: _restoredGroup, ...rest } = parsed;
      void _parsedCursor;
      void _restoredGroup;
      const base = { ...DEFAULT_TRADER_SEARCH_QUERY, ...rest };
      setForm(draftFromQuery(base));
      const nextSortBy = parsed.sortBy ?? DEFAULT_SORT_BY;
      const nextDirection = parsed.sortDirection ?? DEFAULT_SORT_DIRECTION;
      const nextPage = parsed.page ?? 1;
      const nextPageSize =
        parsed.limit && [20, 50, 100].includes(parsed.limit) ? parsed.limit : pageSize;
      setPageSize(nextPageSize);
      setSortBy(nextSortBy);
      setSortDirection(nextDirection);
      setCurrentPage(nextPage);
      void runSearch({
        ...draftToQuery(draftFromQuery(base)),
        sortBy: nextSortBy,
        sortDirection: nextDirection,
        limit: nextPageSize,
        page: nextPage,
      });
    },
    [pageSize, runSearch],
  );

  const urlString = searchParams.toString();
  // Syncs browser navigation (refresh with params, back/forward) into state.
  // The URL is the external system here; syncing it in this effect is intentional.
  // Entering the scanner always runs a search: with URL params it restores
  // that search, without params it loads the default list (venue + period +
  // default sort) instead of leaving a blank page.
  useEffect(() => {
    if (initialUrlRef.current === null) {
      initialUrlRef.current = urlString;
      // Claim the initial URL so a repeated effect run (StrictMode dev
      // double-invoke) does not mistake mount for a back/forward navigation.
      lastWrittenUrlRef.current = urlString;

      restoreFromParams(searchParams);
      return;
    }
    if (urlString === lastWrittenUrlRef.current) return;
    lastWrittenUrlRef.current = urlString;
    restoreFromParams(searchParams);
  }, [urlString, searchParams, restoreFromParams]);

  function openAddForAddresses(addresses: string[]) {
    const byAddress = new Map(rows.map((r) => [r.wallet_address, r]));
    setAddMembers(
      addresses.map((wallet_address) => ({
        venue: byAddress.get(wallet_address)?.venue ?? 'hyperliquid',
        wallet_address,
      })),
    );
    setAddOpen(true);
  }

  const showSkeleton = isSearching && rows.length === 0;
  const showEmpty = hasSearched && !isSearching && rows.length === 0 && !error;

  const start = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = total === 0 ? 0 : Math.min(currentPage * pageSize, total);

  const filtersCount = deriveActiveFilters(
    form,
    (key) => t(key),
    t('filterSheet.lastTradeLabel'),
  ).length;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScannerPageHeader title={t('title')} lastUpdated={lastUpdated} locale={locale} />

      <ScannerToolbar
        period={form.period}
        onPeriodChange={handlePeriodChange}
        venue={form.venue}
        venues={['hyperliquid', 'binance']}
        onVenueChange={handleVenueChange}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((open) => !open)}
        filtersCount={filtersCount}
        disabled={isSearching}
        onSaveFilter={handleSaveFilter}
      />

      <ScannerFiltersPanel
        variant="modal"
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        draft={form}
        onApply={applyDraft}
        onResetFilters={handleResetFilters}
        onApplySavedSearch={handleApplySavedSearch}
        sortBy={sortBy}
        sortDirection={sortDirection}
        disabled={isSearching}
      />

      <div className="flex min-w-0 flex-col gap-4">
        <div className={`flex min-w-0 flex-col gap-4${selected.length > 0 ? 'pb-24' : ''}`}>
          <FilterChips
            draft={form}
            onRemove={handleRemoveMetricFilter}
            onClearAll={handleResetFilters}
            disabled={isSearching}
          />

          {error && (
            <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
              {t(error)}{' '}
              {canRetry && (
                <Button variant="outline" size="sm" className="ml-2" onClick={handleRetry}>
                  {t('retry')}
                </Button>
              )}
            </div>
          )}

          {hasSearched && isSearching && rows.length > 0 && (
            <div className="flex items-center justify-end gap-2">
              <span className="text-muted-foreground inline-flex items-center text-sm">
                <Loader2Icon className="mr-1 h-3 w-3 animate-spin" />
                {t('updating')}
              </span>
            </div>
          )}

          {selected.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="bg-popover/95 fixed bottom-[calc(var(--bottom-nav-height)+var(--safe-area-bottom)+0.75rem)] left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-full border px-3 py-2 shadow-lg backdrop-blur max-sm:right-0 max-sm:bottom-[calc(var(--bottom-nav-height)+var(--safe-area-bottom))] max-sm:left-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:justify-between max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0"
            >
              <span className="text-sm font-medium">
                {t('selectedCount', { count: selected.length })}
              </span>
              {isAuthenticated && (
                <Button
                  size="sm"
                  onClick={() => {
                    const byAddress = new Map(rows.map((r) => [r.wallet_address, r]));
                    setFollowMembers(
                      selected.map((a) => ({
                        venue: byAddress.get(a)?.venue ?? 'hyperliquid',
                        wallet_address: a,
                      })),
                    );
                    setFollowOpen(true);
                  }}
                >
                  {t('follow')}
                </Button>
              )}
              {isAuthenticated && (
                <Button size="sm" onClick={() => openAddForAddresses(selected)}>
                  <PlusIcon className="mr-2 h-4 w-4" />
                  {t('addToGroup')}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
                {t('clearAll')}
              </Button>
            </div>
          )}

          {showSkeleton ? (
            <div className="flex flex-col gap-2" role="status" aria-label={t('loading')}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : (
            rows.length > 0 && (
              <>
                <div className="hidden lg:block">
                  <TraderTable
                    rows={displayRows}
                    period={form.period}
                    sortBy={sortBy}
                    sortDirection={sortDirection}
                    onSortChange={handleSortChange}
                    selectable
                    selected={selected}
                    onSelect={setSelected}
                    onView={(row) => openInNewTab(`/${locale}/traders/${row.wallet_address}`)}
                  />
                </div>
                <TraderMobileList
                  rows={displayRows}
                  period={form.period}
                  selectable
                  selected={selected}
                  onSelect={setSelected}
                  onView={(row) => openInNewTab(`/${locale}/traders/${row.wallet_address}`)}
                  onAdd={
                    isAuthenticated ? (row) => openAddForAddresses([row.wallet_address]) : undefined
                  }
                />
                <ScannerBottomBar
                  compact
                  currentPage={currentPage}
                  totalPages={totalPages}
                  total={total}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                  disabled={isSearching}
                  start={start}
                  end={end}
                />
              </>
            )
          )}

          {showEmpty && (
            <div className="flex flex-col items-center gap-3 py-12">
              <p className="text-muted-foreground text-sm">{t('noTraders')}</p>
              <Button variant="outline" size="sm" onClick={handleReset}>
                {t('resetFilters')}
              </Button>
            </div>
          )}
        </div>
      </div>

      <AddToTraderGroupModal
        open={addOpen}
        onOpenChange={setAddOpen}
        members={addMembers}
        defaultGroupId={groupParam}
        onSuccess={() => setSelected([])}
      />

      <FollowGroupDialog
        open={followOpen}
        onOpenChange={setFollowOpen}
        onConfirm={async (groupId) => {
          await follow.mutateAsync({ wallets: followMembers, groupId });
          setSelected([]);
        }}
      />
    </div>
  );
}
