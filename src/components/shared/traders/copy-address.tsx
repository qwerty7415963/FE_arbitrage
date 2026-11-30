'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { shortAddress } from '@/lib/trader-format';
import { CheckIcon, CopyIcon } from 'lucide-react';

export interface CopyAddressProps {
  address: string;
  short?: boolean;
  /**
   * When paired with `short={false}`, show the shortened address on phones
   * (<640px) and the full address from `sm` up. Prevents long hex addresses
   * from overflowing narrow viewports.
   */
  responsive?: boolean;
  /**
   * Replaces the default `font-mono text-xs` styling on the address text.
   * Use this to size the address when it doubles as a heading.
   */
  textClassName?: string;
  className?: string;
}

export function CopyAddress({
  address,
  short = true,
  responsive = false,
  textClassName = 'font-mono text-xs',
  className,
}: CopyAddressProps) {
  const t = useTranslations('traders');
  const [copied, setCopied] = useState(false);

  async function handleCopy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable — leave the button unchanged.
    }
  }

  const showResponsiveFull = responsive && !short;

  return (
    <span
      className={`inline-flex max-w-full min-w-0 items-center gap-1${className ? ` ${className}` : ''}`}
    >
      {showResponsiveFull ? (
        <>
          <span title={address} className={`hidden min-w-0 break-all sm:inline ${textClassName}`}>
            {address}
          </span>
          <span title={address} className={`min-w-0 sm:hidden ${textClassName}`}>
            {shortAddress(address)}
          </span>
        </>
      ) : (
        <span title={address} className={`min-w-0 ${textClassName}${short ? '' : 'break-all'}`}>
          {short ? shortAddress(address) : address}
        </span>
      )}
      <button
        type="button"
        aria-label={t('copyAddress')}
        title={t('copyAddress')}
        className="text-text-muted hover:text-text-primary focus-visible:ring-focus-ring shrink-0 rounded p-0.5 focus-visible:ring-2 focus-visible:outline-none"
        onClick={(e) => {
          e.stopPropagation();
          void handleCopy();
        }}
      >
        {copied ? (
          <CheckIcon className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <CopyIcon className="h-3.5 w-3.5" aria-hidden />
        )}
      </button>
      {copied && <span className="text-xs">{t('copied')}</span>}
    </span>
  );
}
