'use client';

import { useState } from 'react';
import { cn } from 'cn';

const VENUE_ICON_SRC: Record<string, string> = {
  binance: '/venues/binance.svg',
  hyperliquid: '/venues/hyperliquid.png',
  extended: '/venues/extended.png',
};

interface VenueIconProps {
  code: string;
  size?: number;
  className?: string;
}

export function VenueIcon({ code, size = 18, className }: VenueIconProps) {
  const [failed, setFailed] = useState(false);
  const key = code.trim().toLowerCase();
  const src = VENUE_ICON_SRC[key];

  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'bg-surface-tertiary text-text-secondary inline-flex shrink-0 items-center justify-center rounded-[4px] text-[10px] font-semibold uppercase',
          className,
        )}
        style={{ width: size, height: size }}
      >
        {key.slice(0, 1) || '?'}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('inline-block shrink-0 rounded-[4px] object-contain', className)}
      style={{ width: size, height: size }}
    />
  );
}
