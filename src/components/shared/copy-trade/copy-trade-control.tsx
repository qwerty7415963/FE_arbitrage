'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeftRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyBadge } from '@/components/shared/copy-trade/copy-badge';
import { CopyConfigDialog } from '@/components/shared/copy-trade/copy-config-dialog';
import { useCopyConfigs } from '@/hooks/use-copy-trade';
import { useAuthStore } from '@/lib/stores/auth';
import {
  findWalletCopyConfig,
  sizingLabelKey,
  sizingSuffixKey,
  triggerLabelKey,
  triggerToneClass,
} from '@/lib/copy-trade';
import { formatDecimal, formatUsd } from '@/lib/trader-format';
import type { CopyConfig } from '@/types/copy-trade';

function configSummary(config: CopyConfig, t: ReturnType<typeof useTranslations>): string {
  const sizing = `${t(sizingLabelKey(config.sizing_mode))} · ${formatDecimal(
    config.sizing_value,
  )} ${t(sizingSuffixKey(config.sizing_mode))}`;
  const cap =
    config.max_notional_usd > 0 ? ` · ${t('cap')} ${formatUsd(config.max_notional_usd)}` : '';
  const lev =
    config.leverage_override != null
      ? ` · ${t('leverageOverride')} ${formatDecimal(config.leverage_override)}×`
      : '';
  return `${sizing}${cap}${lev}`;
}

export function CopyTradeControl({ venue, wallet }: { venue: string; wallet: string }) {
  const t = useTranslations('copyTrade');
  const requireAuth = useAuthStore((s) => s.requireAuth);
  const configsQ = useCopyConfigs();
  const config = findWalletCopyConfig(configsQ.data, venue, wallet);
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label={t('copyTrade')}
      className="bg-surface border-border-subtle flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className="bg-copy-auto/10 text-copy-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
        >
          <ArrowLeftRightIcon className="size-4" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{config ? t('manageCopy') : t('copyTrade')}</span>
            {config && (
              <CopyBadge tone={triggerToneClass(config.trigger_mode)}>
                {t(triggerLabelKey(config.trigger_mode))}
              </CopyBadge>
            )}
            {config && !config.enabled && (
              <CopyBadge tone="bg-copy-manual/10 text-copy-manual border-copy-manual/30">
                {t('disabledConfig')}
              </CopyBadge>
            )}
          </div>
          <p className="text-muted-foreground truncate text-xs">
            {config ? configSummary(config, t) : t('copyHint')}
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant={config ? 'outline' : 'default'}
        size="sm"
        onClick={() => {
          if (!requireAuth()) return;
          setOpen(true);
        }}
      >
        {config ? t('manageConfig') : t('copyTrade')}
      </Button>

      <CopyConfigDialog
        open={open}
        onOpenChange={setOpen}
        venue={venue}
        wallet={wallet}
        existingConfig={config ?? null}
      />
    </section>
  );
}
