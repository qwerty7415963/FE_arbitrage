'use client';

import { useTranslations } from 'next-intl';
import { Trash2Icon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { CopyBadge } from '@/components/shared/copy-trade/copy-badge';
import { formatSizingSummary, triggerLabelKey, triggerToneClass } from '@/lib/copy-trade';
import { formatDecimal, formatUsd, shortAddress } from '@/lib/trader-format';
import type { CopyConfig } from '@/types/copy-trade';

export function CopyConfigList({
  configs,
  isLoading,
  error,
  onRetry,
  onToggleEnabled,
  onDelete,
}: {
  configs: CopyConfig[];
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  onToggleEnabled: (config: CopyConfig, enabled: boolean) => void;
  onDelete: (config: CopyConfig) => void;
}) {
  const t = useTranslations('copyTrade');

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-label={t('configs')}>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm">
        {t('errorTitle')}{' '}
        {onRetry ? (
          <Button variant="link" size="sm" onClick={onRetry}>
            {t('retry')}
          </Button>
        ) : null}
      </div>
    );
  }

  if (configs.length === 0) {
    return <div className="text-muted-foreground py-8 text-center text-sm">{t('noConfigs')}</div>;
  }

  return (
    <ul className="divide-border-subtle divide-y">
      {configs.map((config) => {
        const sizingText = formatSizingSummary(config, t);
        return (
          <li
            key={config.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <CopyBadge tone={triggerToneClass(config.trigger_mode)}>
                  {t(triggerLabelKey(config.trigger_mode))}
                </CopyBadge>
                <Link
                  href={`/traders/${config.wallet_address}`}
                  className="font-mono text-sm hover:underline"
                >
                  {shortAddress(config.wallet_address)}
                </Link>
                <span className="text-muted-foreground text-xs capitalize">{config.venue}</span>
                {!config.enabled && (
                  <CopyBadge tone="bg-copy-manual/10 text-copy-manual border-copy-manual/30">
                    {t('disabledConfig')}
                  </CopyBadge>
                )}
                {config.winding_down && (
                  <CopyBadge tone="bg-copy-skipped/10 text-copy-skipped border-copy-skipped/30">
                    {t('windingDownConfig')}
                  </CopyBadge>
                )}
                {config.source_state === 'source_unavailable' && (
                  <CopyBadge tone="bg-copy-failed/10 text-copy-failed border-copy-failed/30">
                    {t('sourceUnavailableConfig')}
                  </CopyBadge>
                )}
                {config.over_capacity && (
                  <CopyBadge tone="bg-copy-skipped/10 text-copy-skipped border-copy-skipped/30">
                    {t('overCapacityConfig')}
                  </CopyBadge>
                )}
              </div>
              <div className="text-muted-foreground text-xs tabular-nums">
                {sizingText}
                {config.max_notional_usd > 0
                  ? ` · ${t('cap')} ${formatUsd(config.max_notional_usd) ?? ''}`
                  : ''}
                {config.leverage_override != null
                  ? ` · ${t('leverageOverride')} ${formatDecimal(config.leverage_override)}×`
                  : ''}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={config.enabled}
                onCheckedChange={(next) => onToggleEnabled(config, next)}
                aria-label={`${t('toggleConfig')} ${shortAddress(config.wallet_address)}`}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${t('removeConfig')} ${shortAddress(config.wallet_address)}`}
                onClick={() => onDelete(config)}
              >
                <Trash2Icon className="size-4" />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
