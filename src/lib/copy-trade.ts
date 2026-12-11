import type {
  CopyAccountStatus,
  CopyConfig,
  CopySignal,
  CopySignalStatus,
  CopySizingMode,
  CopyTriggerMode,
  PaperPosition,
} from '@/types/copy-trade';
import { formatDecimal } from '@/lib/trader-format';

/** Find the single copy config that targets a followed wallet (D4: 1 trader → 1 account). */
export function findWalletCopyConfig(
  configs: CopyConfig[] | undefined,
  venue: string | null | undefined,
  wallet: string | null | undefined,
): CopyConfig | undefined {
  if (!configs || !venue || !wallet) return undefined;
  const target = wallet.toLowerCase();
  return configs.find(
    (c) =>
      c.venue.toLowerCase() === venue.toLowerCase() && c.wallet_address.toLowerCase() === target,
  );
}

export function countConfigsForAccount(
  configs: CopyConfig[] | undefined,
  accountId: string,
): {
  auto: number;
  manual: number;
  total: number;
} {
  const scoped = (configs ?? []).filter((c) => c.paper_account_id === accountId);
  return {
    auto: scoped.filter((c) => c.trigger_mode === 'AUTO').length,
    manual: scoped.filter((c) => c.trigger_mode === 'MANUAL').length,
    total: scoped.length,
  };
}

export function countSignalsByStatus(signals: CopySignal[] | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const signal of signals ?? []) {
    counts[signal.status] = (counts[signal.status] ?? 0) + 1;
  }
  return counts;
}

export function openPositionsOf(positions: PaperPosition[] | undefined): PaperPosition[] {
  return (positions ?? []).filter((p) => p.status === 'OPEN');
}

export function triggerLabelKey(mode: CopyTriggerMode): string {
  return mode === 'AUTO' ? 'triggerAuto' : 'triggerManual';
}

export function triggerToneClass(mode: CopyTriggerMode): string {
  return mode === 'AUTO'
    ? 'bg-copy-auto/10 text-copy-auto border-copy-auto/30'
    : 'bg-copy-manual/10 text-copy-manual border-copy-manual/30';
}

export function sizingLabelKey(mode: CopySizingMode): string {
  switch (mode) {
    case 'FIXED':
      return 'sizingFixed';
    case 'PCT_EQUITY':
      return 'sizingPct';
    case 'RATIO':
      return 'sizingRatio';
  }
}

/**
 * Format a config's sizing without repeating the mode label, e.g.
 * "Fixed · 1,000 USD", "10% of equity", "Ratio · 0.5 × trader size".
 */
export function formatSizingSummary(
  config: Pick<CopyConfig, 'sizing_mode' | 'sizing_value'>,
  t: (key: string) => string,
): string {
  const value = formatDecimal(config.sizing_value) ?? String(config.sizing_value);
  switch (config.sizing_mode) {
    case 'FIXED':
      return `${t('sizingFixed')} · ${value} ${t('valueFixedSuffix')}`;
    case 'PCT_EQUITY':
      return `${value}${t('valuePctSuffix')}`;
    case 'RATIO':
      return `${t('sizingRatio')} · ${value} ${t('valueRatioSuffix')}`;
  }
}

export function sizingSuffixKey(mode: CopySizingMode): string {
  switch (mode) {
    case 'FIXED':
      return 'valueFixedSuffix';
    case 'PCT_EQUITY':
      return 'valuePctSuffix';
    case 'RATIO':
      return 'valueRatioSuffix';
  }
}

export function signalStatusLabelKey(status: CopySignalStatus): string {
  switch (status) {
    case 'PENDING':
      return 'statusPending';
    case 'EXECUTED':
      return 'statusExecuted';
    case 'SKIPPED':
      return 'statusSkipped';
    case 'FAILED':
      return 'statusFailed';
    case 'EXPIRED':
      return 'statusExpired';
    case 'CANCELLED_BY_RESET':
      return 'statusCancelledByReset';
  }
}

export function accountStatusLabelKey(status: CopyAccountStatus): string {
  return status === 'ARCHIVED' ? 'statusArchived' : 'statusActive';
}

/**
 * Skip/fail tones are first-class: skipped is a warning, failed is danger,
 * pending is the actionable accent, executed is financial-positive.
 */
export function signalStatusToneClass(status: CopySignalStatus): string {
  switch (status) {
    case 'EXECUTED':
      return 'bg-copy-copied/10 text-copy-copied border-copy-copied/30';
    case 'PENDING':
      return 'bg-copy-auto/10 text-copy-auto border-copy-auto/30';
    case 'SKIPPED':
      return 'bg-copy-skipped/10 text-copy-skipped border-copy-skipped/30';
    case 'FAILED':
      return 'bg-copy-failed/10 text-copy-failed border-copy-failed/30';
    case 'EXPIRED':
      return 'bg-copy-manual/10 text-copy-manual border-copy-manual/30';
    case 'CANCELLED_BY_RESET':
      return 'bg-muted text-muted-foreground border-border-strong';
  }
}

const SKIP_REASON_KEYS: Record<string, string> = {
  opposite_position_open: 'skipReasonOpposite',
  no_matching_position: 'skipReasonNoPosition',
  insufficient_margin: 'skipReasonMargin',
  liquidated: 'reasonLiquidated',
  PRICE_WORSE_THAN_TRADER: 'skipReasonPriceWorse',
  NO_POSITION_BASELINE: 'skipReasonNoBaseline',
  DUST_BELOW_STEP: 'skipReasonDust',
  CONFIG_CONTRIBUTION_EXCEEDED: 'skipReasonContribution',
  ORDER_BUDGET_EXHAUSTED: 'skipReasonBudget',
  RISK_EXPOSURE: 'skipReasonRiskExposure',
  RISK_COIN_NOTIONAL: 'skipReasonRiskCoin',
  RISK_MAX_POSITIONS: 'skipReasonRiskPositions',
  RISK_MARK_STALE: 'skipReasonMarkStale',
  RISK_PAUSED: 'skipReasonRiskPaused',
  RISK_DAILY_LOSS: 'skipReasonDailyLoss',
  RISK_DRAWDOWN: 'skipReasonDrawdown',
  RISK_MAX_NOTIONAL: 'skipReasonMaxNotional',
  CONFIG_WINDING_DOWN: 'skipReasonWindingDown',
  SOURCE_UNAVAILABLE: 'skipReasonSourceUnavailable',
  rejected: 'reasonRejected',
};

export function signalReasonKey(reason: string | null | undefined): string {
  if (!reason) return 'reasonFallback';
  return SKIP_REASON_KEYS[reason] ?? 'reasonFallback';
}
