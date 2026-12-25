'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon, SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { VenueIcon } from './venue-icon';
import { filterMarketPairs, type MarketPair } from '@/lib/market-search';
import { cn } from 'cn';

interface PairSearchProps {
  value: MarketPair | null;
  pairs: readonly MarketPair[];
  loading?: boolean;
  onSelect: (pair: MarketPair) => void;
  ariaLabel: string;
  placeholder: string;
  loadingText: string;
  emptyText: string;
  disabled?: boolean;
  className?: string;
}

const MAX_RESULTS = 60;

export function PairSearch({
  value,
  pairs,
  loading = false,
  onSelect,
  ariaLabel,
  placeholder,
  loadingText,
  emptyText,
  disabled = false,
  className,
}: PairSearchProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const results = useMemo(() => filterMarketPairs(pairs, query, MAX_RESULTS), [pairs, query]);

  useEffect(() => {
    if (!open) return;
    const id = `${listboxId}-opt-${activeIndex}`;
    document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, listboxId, open]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node | null)) {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  function close() {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
  }

  function openList() {
    setOpen(true);
    setQuery('');
    setActiveIndex(0);
  }

  function choose(pair: MarketPair) {
    onSelect(pair);
    close();
    inputRef.current?.blur();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      if (results.length > 0) {
        setActiveIndex((index) => (index + 1) % results.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      if (results.length > 0) {
        setActiveIndex((index) => (index - 1 + results.length) % results.length);
      }
      return;
    }
    if (event.key === 'Enter') {
      if (!open) {
        openList();
        return;
      }
      event.preventDefault();
      const pair = results[activeIndex];
      if (pair) choose(pair);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      inputRef.current?.blur();
      return;
    }
    if (event.key === 'Tab') {
      close();
    }
  }

  const activeOptionId =
    open && results[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined;
  const showLoading = loading && results.length === 0;

  return (
    <div ref={rootRef} className={cn('relative w-64 max-w-full', className)}>
      <div className="relative">
        <SearchIcon
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          className="pr-14 pl-8"
          value={open ? query : (value?.symbol ?? '')}
          placeholder={placeholder}
          onFocus={() => {
            if (disabled) return;
            openList();
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            if (!open) setOpen(true);
          }}
          onClick={() => {
            if (!disabled && !open) openList();
          }}
          onKeyDown={handleKeyDown}
        />
        {!open && value ? (
          <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-7 max-w-16 -translate-y-1/2 truncate text-xs">
            {value.venueName}
          </span>
        ) : null}
        <ChevronDownIcon
          className={cn(
            'text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 transition-transform',
            open && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </div>

      {open ? (
        <div className="bg-elevated/95 border-border absolute top-full left-0 z-30 mt-1.5 w-full overflow-hidden rounded-xl border shadow-2xl backdrop-blur-md">
          <ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-80 overflow-y-auto py-1.5"
          >
            {showLoading ? (
              <li className="text-muted-foreground px-2.5 py-2 text-xs" role="status">
                {loadingText}
              </li>
            ) : results.length === 0 ? (
              <li className="text-muted-foreground px-2.5 py-2 text-xs">{emptyText}</li>
            ) : (
              results.map((pair, index) => {
                const selected =
                  value?.venueCode === pair.venueCode && value?.symbol === pair.symbol;
                const active = index === activeIndex;
                return (
                  <li
                    key={`${pair.venueCode}:${pair.symbol}`}
                    id={`${listboxId}-opt-${index}`}
                    role="option"
                    aria-selected={selected}
                  >
                    <button
                      type="button"
                      tabIndex={-1}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors',
                        active ? 'bg-interactive-hover' : 'bg-transparent',
                        selected && 'bg-primary/10',
                      )}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(pair)}
                    >
                      <VenueIcon code={pair.venueCode} size={18} />
                      <span className="text-text-primary truncate font-medium">{pair.symbol}</span>
                      <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                        {pair.venueName}
                      </span>
                      {selected ? (
                        <CheckIcon
                          className="text-primary-text size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
