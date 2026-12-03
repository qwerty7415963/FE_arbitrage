'use client';

import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { StarIcon, TrendingUpIcon, WalletIcon } from 'lucide-react';
import type { SearchMarketItem, SearchWalletItem } from '@/types/search';

type SearchResultItemProps = {
  id: string;
  active: boolean;
  onSelect: () => void;
  onActive: () => void;
} & ({ kind: 'wallet'; item: SearchWalletItem } | { kind: 'market'; item: SearchMarketItem });

function VenueBadges({ venues }: { venues: { code: string; name: string }[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {venues.map((venue) => (
        <span
          key={venue.code}
          title={venue.name}
          className="bg-surface-secondary text-text-secondary rounded px-1.5 py-0.5 text-[10px] font-medium uppercase"
        >
          {venue.code}
        </span>
      ))}
    </span>
  );
}

export function SearchResultItem(props: SearchResultItemProps) {
  const t = useTranslations('search');
  const { id, active, onSelect, onActive } = props;

  if (props.kind === 'wallet') {
    const item = props.item;
    const label = item.display_name?.trim() ? item.display_name : item.address;
    const subtitle = item.display_name?.trim() ? item.address : null;
    return (
      <div
        id={id}
        role="option"
        aria-selected={active}
        tabIndex={-1}
        onMouseEnter={onActive}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onSelect}
        className={cn(
          'flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm',
          active ? 'bg-interactive-hover text-foreground' : 'text-text-primary',
        )}
      >
        <span className="bg-surface-secondary text-text-secondary flex size-8 shrink-0 items-center justify-center rounded-full">
          <WalletIcon className="h-4 w-4" aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-medium">{label}</span>
          {subtitle ? (
            <span className="text-muted-foreground truncate font-mono text-xs">{subtitle}</span>
          ) : null}
        </span>
        <VenueBadges venues={item.venues} />
      </div>
    );
  }

  const item = props.item;
  const subtitle = [item.venue_name, item.base_asset].filter(Boolean).join(' · ');
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      tabIndex={-1}
      onMouseEnter={onActive}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onSelect}
      className={cn(
        'flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm',
        active ? 'bg-interactive-hover text-foreground' : 'text-text-primary',
      )}
    >
      <span className="bg-surface-secondary text-text-secondary flex size-8 shrink-0 items-center justify-center rounded-full">
        <TrendingUpIcon className="h-4 w-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium">{item.market}</span>
        <span className="text-muted-foreground truncate text-xs">{subtitle}</span>
      </span>
      {item.watched ? (
        <span className="bg-warning-subtle text-warning inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium">
          <StarIcon className="h-3 w-3" aria-hidden />
          {t('watched')}
        </span>
      ) : null}
      <span
        title={item.venue_name}
        className="bg-surface-secondary text-text-secondary rounded px-1.5 py-0.5 text-[10px] font-medium uppercase"
      >
        {item.venue}
      </span>
    </div>
  );
}
