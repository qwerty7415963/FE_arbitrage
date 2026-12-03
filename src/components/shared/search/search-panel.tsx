'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { ClockIcon, Loader2Icon, SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter } from '@/i18n/navigation';
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  type RecentSearch,
} from '@/lib/recent-searches';
import { SEARCH_MIN_QUERY_LENGTH, useSearchSuggest } from '@/hooks/use-search-suggest';
import type { SearchMarketItem, SearchWalletItem } from '@/types/search';
import { SearchResultItem } from './search-result-item';

type SearchOption =
  | { type: 'wallet'; key: string; item: SearchWalletItem }
  | { type: 'market'; key: string; item: SearchMarketItem }
  | { type: 'recent'; key: string; item: RecentSearch };

export interface SearchPanelProps {
  variant?: 'inline' | 'dialog';
  autoFocus?: boolean;
  className?: string;
  onClose?: () => void;
  onNavigate?: () => void;
}

export function SearchPanel({
  variant = 'inline',
  autoFocus = false,
  className,
  onClose,
  onNavigate,
}: SearchPanelProps) {
  const t = useTranslations('search');
  const router = useRouter();
  const baseId = useId().replace(/:/g, '');
  const listboxId = `${baseId}-listbox`;
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [open, setOpen] = useState(autoFocus);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recents, setRecents] = useState<RecentSearch[]>([]);
  const [isMac, setIsMac] = useState(false);

  const trimmedQuery = query.trim();
  const showResults = trimmedQuery.length >= SEARCH_MIN_QUERY_LENGTH;
  const showRecent = trimmedQuery.length === 0;
  const showHint = trimmedQuery.length > 0 && !showResults;
  const showShortcutHint = variant === 'inline' && trimmedQuery.length === 0;

  const results = useSearchSuggest(debouncedQuery, { limit: 5 });
  const waitingForDebounce = showResults && debouncedQuery !== trimmedQuery;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecents(getRecentSearches());
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  const walletOptions = useMemo(
    () =>
      results.wallets.map<SearchOption>((item) => ({
        type: 'wallet',
        key: `wallet:${item.address}`,
        item,
      })),
    [results.wallets],
  );

  const marketOptions = useMemo(
    () =>
      results.markets.map<SearchOption>((item) => ({
        type: 'market',
        key: `market:${item.venue}:${item.market}`,
        item,
      })),
    [results.markets],
  );

  const recentOptions = useMemo(
    () =>
      recents.map<SearchOption>((item) => ({
        type: 'recent',
        key: `recent:${item.id}`,
        item,
      })),
    [recents],
  );

  const options = useMemo(
    () => (showResults ? [...walletOptions, ...marketOptions] : showRecent ? recentOptions : []),
    [showResults, showRecent, walletOptions, marketOptions, recentOptions],
  );

  const activeOption =
    activeIndex >= 0 && activeIndex < options.length ? options[activeIndex] : undefined;
  const optionDomId = (index: number) => `${baseId}-option-${index}`;

  const total = results.wallets.length + results.markets.length;
  const isBusy = results.isLoading || results.isFetching || waitingForDebounce;
  const hasResults = total > 0;
  const showError = showResults && results.isError && !hasResults;
  const showLoading = showResults && isBusy && !hasResults;
  const showEmpty = showResults && !isBusy && !results.isError && !hasResults;
  const showPanel = open && (showRecent || showHint || showResults);

  function navigate(path: string, venue: string) {
    const separator = path.includes('?') ? '&' : '?';
    router.push(`${path}${separator}venue=${encodeURIComponent(venue)}`);
    setOpen(false);
    onNavigate?.();
  }

  function handleSelect(option: SearchOption) {
    if (option.type === 'wallet') {
      const item = option.item;
      const address = item.address.toLowerCase();
      const displayName = item.display_name?.trim() || null;
      const next = addRecentSearch({
        id: `wallet:${address}`,
        kind: 'wallet',
        label: displayName ?? address,
        subtitle: displayName ? address : undefined,
        path: `/traders/${address}`,
        venue: item.venue,
      });
      setRecents(next);
      navigate(`/traders/${address}`, item.venue);
      return;
    }

    if (option.type === 'market') {
      const item = option.item;
      const next = addRecentSearch({
        id: `market:${item.venue}:${item.market}`,
        kind: 'market',
        label: item.market,
        subtitle: item.venue_name || item.venue,
        path: `/traders/markets/${encodeURIComponent(item.market)}`,
        venue: item.venue,
      });
      setRecents(next);
      navigate(`/traders/markets/${encodeURIComponent(item.market)}`, item.venue);
      return;
    }

    navigate(option.item.path, option.item.venue);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
    setActiveIndex(-1);
    setOpen(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      onClose?.();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      if (options.length === 0) return;
      setActiveIndex((current) => (current < 0 ? 0 : (current + 1) % options.length));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (options.length === 0) return;
      setActiveIndex((current) =>
        current <= 0 ? options.length - 1 : (current - 1) % options.length,
      );
      return;
    }

    if (event.key === 'Enter') {
      if (!showPanel) return;
      const choice = activeOption ?? options[0];
      if (!choice) return;
      event.preventDefault();
      handleSelect(choice);
    }
  }

  let statusText = '';
  if (showResults) {
    if (results.isError) statusText = t('error');
    else if (isBusy) statusText = t('loading');
    else if (!hasResults) statusText = t('noResults', { query: trimmedQuery });
    else statusText = t('resultsStatus', { count: total });
  }

  function handleClearRecent() {
    setRecents(clearRecentSearches());
  }

  const panelClasses =
    variant === 'dialog'
      ? 'mt-1 max-h-[min(60vh,28rem)] overflow-y-auto rounded-lg border p-1'
      : 'bg-elevated absolute top-full right-0 left-0 z-50 mt-1 max-h-[min(70vh,28rem)] overflow-y-auto rounded-lg border p-1 shadow-lg';

  return (
    <div ref={rootRef} className={cn('relative w-full', className)}>
      <div className="relative">
        <SearchIcon
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2"
          aria-hidden
        />
        <Input
          type="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && activeOption ? optionDomId(activeIndex) : undefined}
          aria-label={t('placeholder')}
          aria-keyshortcuts="Control+K Meta+K"
          placeholder={t('placeholder')}
          autoFocus={autoFocus}
          value={query}
          onChange={handleChange}
          onFocus={() => {
            setRecents(getRecentSearches());
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'pl-8',
            showShortcutHint && 'pr-20',
            variant === 'dialog' ? 'h-11 text-base' : 'h-9',
          )}
        />
        {showShortcutHint ? (
          <span
            className="text-muted-foreground pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1"
            aria-hidden
          >
            <kbd className="bg-surface-secondary border-border flex h-5 min-w-5 items-center justify-center rounded border px-1 font-sans text-[11px] leading-none font-medium">
              {isMac ? '⌘' : 'Ctrl'}
            </kbd>
            <kbd className="bg-surface-secondary border-border flex h-5 min-w-5 items-center justify-center rounded border px-1 font-sans text-[11px] leading-none font-medium">
              K
            </kbd>
          </span>
        ) : null}
        {isBusy && showResults ? (
          <Loader2Icon
            className="text-muted-foreground absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 animate-spin"
            aria-hidden
          />
        ) : null}
      </div>

      <div className="sr-only" role="status" aria-live="polite">
        {statusText}
      </div>

      {showPanel ? (
        <div className={cn('bg-elevated', panelClasses)}>
          {showRecent ? (
            <div className="flex flex-col">
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-muted-foreground text-xs font-medium uppercase">
                  {t('recent')}
                </span>
                {recents.length > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleClearRecent}
                    className="text-muted-foreground"
                  >
                    {t('clearRecent')}
                  </Button>
                ) : null}
              </div>
              {recents.length === 0 ? (
                <p className="text-muted-foreground px-2.5 pb-2 text-sm">{t('hint')}</p>
              ) : (
                <div role="listbox" id={listboxId} aria-label={t('recent')}>
                  {recentOptions.map((option, index) => {
                    const item = option.item as RecentSearch;
                    const active = index === activeIndex;
                    return (
                      <div
                        key={option.key}
                        id={optionDomId(index)}
                        role="option"
                        aria-selected={active}
                        tabIndex={-1}
                        onMouseEnter={() => setActiveIndex(index)}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => handleSelect(option)}
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm',
                          active ? 'bg-interactive-hover text-foreground' : 'text-text-primary',
                        )}
                      >
                        <span className="bg-surface-secondary text-text-secondary flex size-8 shrink-0 items-center justify-center rounded-full">
                          <ClockIcon className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="truncate font-medium">{item.label}</span>
                          {item.subtitle ? (
                            <span className="text-muted-foreground truncate text-xs">
                              {item.subtitle}
                            </span>
                          ) : null}
                        </span>
                        <span className="bg-surface-secondary text-text-secondary rounded px-1.5 py-0.5 text-[10px] font-medium uppercase">
                          {item.venue}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {showHint ? (
            <p className="text-muted-foreground px-2.5 py-2 text-sm">{t('minChars')}</p>
          ) : null}

          {showResults ? (
            <>
              {showLoading ? (
                <p className="text-muted-foreground flex items-center gap-2 px-2.5 py-2 text-sm">
                  <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden />
                  {t('loading')}
                </p>
              ) : null}

              {showError ? (
                <div className="flex flex-col items-start gap-2 px-2.5 py-2">
                  <p className="text-destructive text-sm">{t('error')}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => results.refetch()}
                  >
                    {t('retry')}
                  </Button>
                </div>
              ) : null}

              {showEmpty ? (
                <p className="text-muted-foreground px-2.5 py-2 text-sm">
                  {t('noResults', { query: trimmedQuery })}
                </p>
              ) : null}

              {!showError && hasResults ? (
                <div role="listbox" id={listboxId} aria-label={t('results')}>
                  {walletOptions.length > 0 ? (
                    <div role="group" aria-label={t('wallets')}>
                      <p className="text-muted-foreground px-2 pt-1.5 pb-1 text-xs font-semibold uppercase">
                        {t('wallets')}
                      </p>
                      {walletOptions.map((option, index) => (
                        <SearchResultItem
                          key={option.key}
                          id={optionDomId(index)}
                          kind="wallet"
                          item={option.item as SearchWalletItem}
                          active={index === activeIndex}
                          onActive={() => setActiveIndex(index)}
                          onSelect={() => handleSelect(option)}
                        />
                      ))}
                    </div>
                  ) : null}

                  {marketOptions.length > 0 ? (
                    <div role="group" aria-label={t('markets')}>
                      <p className="text-muted-foreground px-2 pt-1.5 pb-1 text-xs font-semibold uppercase">
                        {t('markets')}
                      </p>
                      {marketOptions.map((option, index) => {
                        const optionIndex = walletOptions.length + index;
                        return (
                          <SearchResultItem
                            key={option.key}
                            id={optionDomId(optionIndex)}
                            kind="market"
                            item={option.item as SearchMarketItem}
                            active={optionIndex === activeIndex}
                            onActive={() => setActiveIndex(optionIndex)}
                            onSelect={() => handleSelect(option)}
                          />
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
