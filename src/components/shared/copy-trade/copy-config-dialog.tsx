'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2Icon } from 'lucide-react';
import { cn } from 'cn';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/infrastructure/api-client';
import {
  useCopyAccounts,
  useCreateCopyConfig,
  useDeleteCopyConfig,
  useUpdateCopyConfig,
} from '@/hooks/use-copy-trade';
import { useAuthStore } from '@/lib/stores/auth';
import { sizingLabelKey, sizingSuffixKey, triggerLabelKey } from '@/lib/copy-trade';
import { shortAddress } from '@/lib/trader-format';
import type { FollowedWallet } from '@/types/trader';
import {
  COPY_ENTRY_GUARDS,
  COPY_GROUP_WINDOWS,
  COPY_SIZING_MODES,
  COPY_TRIGGER_MODES,
  type CopyConfig,
  type CopyEntryGuard,
  type CopySizingMode,
  type CopyTriggerMode,
} from '@/types/copy-trade';

interface CopyConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  venue?: string;
  wallet?: string;
  existingConfig?: CopyConfig | null;
  /** Lock the target account (used when creating from an account page). */
  fixedAccountId?: string;
  /** Followed traders to pick from when no fixed wallet is supplied. */
  walletOptions?: FollowedWallet[];
  /** True while the followed-trader list is still loading. */
  isLoadingOptions?: boolean;
}

function traderKey(venue: string, wallet: string): string {
  return `${venue.toLowerCase()}:${wallet.toLowerCase()}`;
}

export function CopyConfigDialog({
  open,
  onOpenChange,
  venue,
  wallet,
  existingConfig,
  fixedAccountId,
  walletOptions,
  isLoadingOptions = false,
}: CopyConfigDialogProps) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const toast = useToast();
  const accountsQ = useCopyAccounts();
  const createConfig = useCreateCopyConfig();
  const updateConfig = useUpdateCopyConfig();
  const deleteConfig = useDeleteCopyConfig();

  const accounts = accountsQ.data ?? [];
  const traderOptions = walletOptions ?? [];
  const defaultAccountId =
    fixedAccountId ?? existingConfig?.paper_account_id ?? accounts[0]?.id ?? '';
  const defaultTraderKey = existingConfig
    ? traderKey(existingConfig.venue, existingConfig.wallet_address)
    : venue && wallet
      ? traderKey(venue, wallet)
      : traderOptions.length > 0
        ? traderKey(traderOptions[0].venue, traderOptions[0].wallet_address)
        : '';

  const [accountId, setAccountId] = useState(defaultAccountId);
  const [selectedTrader, setSelectedTrader] = useState(defaultTraderKey);
  const [trigger, setTrigger] = useState<CopyTriggerMode>(existingConfig?.trigger_mode ?? 'AUTO');
  const [sizing, setSizing] = useState<CopySizingMode>(existingConfig?.sizing_mode ?? 'FIXED');
  const [value, setValue] = useState(existingConfig ? String(existingConfig.sizing_value) : '1000');
  const [cap, setCap] = useState(
    existingConfig && existingConfig.max_notional_usd > 0
      ? String(existingConfig.max_notional_usd)
      : '',
  );
  const [leverageOverride, setLeverageOverride] = useState(
    existingConfig?.leverage_override != null ? String(existingConfig.leverage_override) : '',
  );
  const [maxPosition, setMaxPosition] = useState(
    existingConfig && existingConfig.max_notional_per_position > 0
      ? String(existingConfig.max_notional_per_position)
      : '',
  );
  const [entryGuard, setEntryGuard] = useState<CopyEntryGuard>(
    existingConfig?.entry_guard ?? 'strict',
  );
  const [groupWindow, setGroupWindow] = useState(existingConfig?.group_window_ms ?? 250);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Reset the draft each time the dialog opens (or the target config/account list changes).
  useEffect(() => {
    if (!open) return;
    // Reset the draft when the dialog opens; this mirrors the incoming config
    // rather than deriving it during render, which would fight user edits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAccountId(defaultAccountId);
    setSelectedTrader(defaultTraderKey);
    setTrigger(existingConfig?.trigger_mode ?? 'AUTO');
    setSizing(existingConfig?.sizing_mode ?? 'FIXED');
    setValue(existingConfig ? String(existingConfig.sizing_value) : '1000');
    setCap(
      existingConfig && existingConfig.max_notional_usd > 0
        ? String(existingConfig.max_notional_usd)
        : '',
    );
    setLeverageOverride(
      existingConfig?.leverage_override != null ? String(existingConfig.leverage_override) : '',
    );
    setMaxPosition(
      existingConfig && existingConfig.max_notional_per_position > 0
        ? String(existingConfig.max_notional_per_position)
        : '',
    );
    setEntryGuard(existingConfig?.entry_guard ?? 'strict');
    setGroupWindow(existingConfig?.group_window_ms ?? 250);
    setError(null);
    setConfirmRemove(false);
  }, [open, existingConfig, defaultAccountId, defaultTraderKey]);

  const selectedOption = traderOptions.find(
    (option) => traderKey(option.venue, option.wallet_address) === selectedTrader,
  );
  const effectiveVenue = existingConfig?.venue ?? selectedOption?.venue ?? venue ?? '';
  const effectiveWallet =
    existingConfig?.wallet_address ?? selectedOption?.wallet_address ?? wallet ?? '';
  const hasTrader = Boolean(effectiveVenue && effectiveWallet);

  const isSubmitting = createConfig.isPending || updateConfig.isPending || deleteConfig.isPending;
  const hasAccounts = accounts.length > 0;
  const dialogTitle = existingConfig
    ? t('configDialogTitleEdit')
    : fixedAccountId
      ? t('configDialogTitleAccount')
      : t('copyDialogTitle');
  const dialogDescription = existingConfig
    ? t('configDialogDescEdit')
    : fixedAccountId
      ? t('configDialogDescAccount')
      : t('copyDialogSubtitle');

  const valueHint = useMemo(
    () =>
      sizing === 'PCT_EQUITY'
        ? `${t('sizingPct')} · ${t('sizingPctHint')}`
        : `${t(sizingLabelKey(sizing))} · ${t(sizingSuffixKey(sizing))}`,
    [sizing, t],
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!useAuthStore.getState().requireAuth()) return;

    if (!accountId) {
      setError(t('validationAccount'));
      return;
    }
    if (!hasTrader) {
      setError(t('validationTrader'));
      return;
    }

    const parsedValue = Number(value);
    if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
      setError(t('validationSizingValue'));
      return;
    }
    if (sizing === 'PCT_EQUITY' && parsedValue > 100) {
      setError(t('validationPct'));
      return;
    }

    const parsedCap = cap.trim() === '' ? undefined : Number(cap);
    if (parsedCap !== undefined && (!Number.isFinite(parsedCap) || parsedCap < 0)) {
      setError(t('validationCap'));
      return;
    }
    const parsedMaxPosition = maxPosition.trim() === '' ? undefined : Number(maxPosition);
    if (
      parsedMaxPosition !== undefined &&
      (!Number.isFinite(parsedMaxPosition) || parsedMaxPosition < 0)
    ) {
      setError(t('validationCap'));
      return;
    }

    const parsedLeverage = leverageOverride.trim() === '' ? null : Number(leverageOverride);
    if (
      parsedLeverage !== null &&
      (!Number.isFinite(parsedLeverage) || parsedLeverage < 1 || parsedLeverage > 50)
    ) {
      setError(t('validationLeverage'));
      return;
    }

    try {
      if (existingConfig) {
        await updateConfig.mutateAsync({
          id: existingConfig.id,
          patch: {
            paper_account_id: accountId,
            trigger_mode: trigger,
            sizing_mode: sizing,
            sizing_value: parsedValue,
            max_notional_usd: parsedCap ?? 0,
            max_notional_per_signal: parsedCap ?? 0,
            max_notional_per_position: parsedMaxPosition ?? 0,
            leverage_override: parsedLeverage,
            entry_guard: entryGuard,
            group_window_ms: groupWindow,
          },
        });
      } else {
        await createConfig.mutateAsync({
          paper_account_id: accountId,
          venue: effectiveVenue,
          wallet_address: effectiveWallet.toLowerCase(),
          trigger_mode: trigger,
          sizing_mode: sizing,
          sizing_value: parsedValue,
          max_notional_usd: parsedCap ?? 0,
          max_notional_per_signal: parsedCap ?? 0,
          max_notional_per_position: parsedMaxPosition ?? 0,
          leverage_override: parsedLeverage,
          entry_guard: entryGuard,
          group_window_ms: groupWindow,
        });
      }
      toast.showSuccess(t('configSaved'));
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'COPY-001') {
        setError(t('copyRequiresFollow'));
      }
      if (err instanceof ApiError && err.code === 'COPY-002') {
        setError(t('copyCapacityReached'));
      }
      // Other API errors are surfaced as a toast by the mutation hook.
    }
  }

  async function handleRemove() {
    if (!existingConfig) return;
    if (!useAuthStore.getState().requireAuth()) return;
    try {
      await deleteConfig.mutateAsync(existingConfig.id);
      toast.showSuccess(t('configRemoved'));
      onOpenChange(false);
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </DialogHeader>

        {!hasAccounts && !accountsQ.isLoading ? (
          <div className="flex flex-col gap-3">
            <p className="text-muted-foreground text-sm">{t('noAccountsForConfig')}</p>
            <Link href="/copy-trade">
              <Button type="button" variant="outline">
                {t('goToAccounts')}
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {error && (
              <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
                {error}
              </div>
            )}

            {walletOptions !== undefined && !hasTrader ? (
              <div className="text-muted-foreground flex flex-col gap-2 text-sm">
                <p>{isLoadingOptions ? tc('loading') : t('noAvailableTraders')}</p>
                {isLoadingOptions ? null : (
                  <Link href="/traders">
                    <Button type="button" variant="outline">
                      {t('goToTraders')}
                    </Button>
                  </Link>
                )}
              </div>
            ) : null}

            {!existingConfig && traderOptions.length > 0 ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="copy-trader-select">{t('trader')}</Label>
                <select
                  id="copy-trader-select"
                  aria-label={t('trader')}
                  value={selectedTrader}
                  onChange={(e) => setSelectedTrader(e.target.value)}
                  className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring focus-visible:ring-focus-ring/30 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
                >
                  {traderOptions.map((option) => (
                    <option
                      key={traderKey(option.venue, option.wallet_address)}
                      value={traderKey(option.venue, option.wallet_address)}
                    >
                      {option.display_name || option.alias || shortAddress(option.wallet_address)} ·{' '}
                      {option.venue}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <Label htmlFor="copy-target-account">{t('targetAccount')}</Label>
              <select
                id="copy-target-account"
                aria-label={t('targetAccount')}
                value={accountId}
                disabled={Boolean(fixedAccountId)}
                onChange={(e) => setAccountId(e.target.value)}
                className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring focus-visible:ring-focus-ring/30 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2 disabled:opacity-60"
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-text-secondary text-sm font-medium">{t('triggerMode')}</span>
              <div
                role="group"
                aria-label={t('triggerMode')}
                className="border-border-strong inline-flex w-full overflow-hidden rounded-lg border"
              >
                {COPY_TRIGGER_MODES.map((mode) => {
                  const active = trigger === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTrigger(mode)}
                      className={cn(
                        'flex-1 px-3 py-1.5 text-sm font-medium transition-colors',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-interactive-hover hover:text-foreground',
                      )}
                    >
                      {t(triggerLabelKey(mode))}
                    </button>
                  );
                })}
              </div>
              <span className="text-muted-foreground text-xs">
                {trigger === 'AUTO' ? t('autoHint') : t('manualHint')}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-text-secondary text-sm font-medium">{t('sizingMode')}</span>
              <div
                role="group"
                aria-label={t('sizingMode')}
                className="border-border-strong inline-flex w-full overflow-hidden rounded-lg border"
              >
                {COPY_SIZING_MODES.map((mode) => {
                  const active = sizing === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSizing(mode)}
                      className={cn(
                        'flex-1 px-2 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-interactive-hover hover:text-foreground',
                      )}
                    >
                      {t(sizingLabelKey(mode))}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="copy-sizing-value">{t('sizingValue')}</Label>
                <Input
                  id="copy-sizing-value"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
                <span className="text-muted-foreground text-[11px]">{valueHint}</span>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="copy-max-notional">{t('cap')}</Label>
                <Input
                  id="copy-max-notional"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder={t('noCap')}
                  value={cap}
                  onChange={(e) => setCap(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="copy-max-position">{t('maxPosition')}</Label>
                <Input
                  id="copy-max-position"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder={t('noCap')}
                  value={maxPosition}
                  onChange={(e) => setMaxPosition(e.target.value)}
                />
              </div>
            </div>

            <details className="border-border-subtle rounded-lg border p-3">
              <summary className="cursor-pointer text-sm font-medium">{t('advanced')}</summary>
              <div className="mt-3 flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="copy-entry-guard">{t('entryGuard')}</Label>
                    <select
                      id="copy-entry-guard"
                      value={entryGuard}
                      onChange={(e) => setEntryGuard(e.target.value as CopyEntryGuard)}
                      className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring focus-visible:ring-focus-ring/30 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
                    >
                      {COPY_ENTRY_GUARDS.map((guard) => (
                        <option key={guard} value={guard}>
                          {guard === 'strict' ? t('guardStrict') : t('guardOff')}
                        </option>
                      ))}
                    </select>
                    <span className="text-muted-foreground text-[11px]">{t('guardHint')}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="copy-group-window">{t('groupWindow')}</Label>
                    <select
                      id="copy-group-window"
                      value={groupWindow}
                      onChange={(e) => setGroupWindow(Number(e.target.value))}
                      className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring focus-visible:ring-focus-ring/30 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
                    >
                      {COPY_GROUP_WINDOWS.map((window) => (
                        <option key={window} value={window}>
                          {window === 0 ? t('groupWindowOff') : `${window} ms`}
                        </option>
                      ))}
                    </select>
                    <span className="text-muted-foreground text-[11px]">
                      {t('groupWindowHint')}
                    </span>
                  </div>
                </div>
              </div>
            </details>

            <div className="flex flex-col gap-2">
              <Label htmlFor="copy-leverage-override">{t('leverageOverride')}</Label>
              <Input
                id="copy-leverage-override"
                type="number"
                inputMode="decimal"
                min="1"
                max="50"
                step="0.1"
                placeholder={t('useAccountDefault')}
                value={leverageOverride}
                onChange={(e) => setLeverageOverride(e.target.value)}
              />
            </div>

            <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between">
              <div className="flex flex-col gap-2">
                {existingConfig && !confirmRemove ? (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setConfirmRemove(true)}
                    disabled={isSubmitting}
                  >
                    {t('removeConfig')}
                  </Button>
                ) : null}
                {existingConfig && confirmRemove ? (
                  <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
                    <p>
                      {t('deleteConfigConfirm', {
                        trader: shortAddress(existingConfig.wallet_address),
                        venue: existingConfig.venue,
                      })}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmRemove(false)}
                        disabled={isSubmitting}
                      >
                        {tc('cancel')}
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleRemove()}
                        disabled={isSubmitting}
                      >
                        {t('removeConfig')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                >
                  {tc('cancel')}
                </Button>
                <Button type="submit" disabled={isSubmitting || !hasAccounts || !hasTrader}>
                  {isSubmitting ? <Loader2Icon className="mr-2 size-4 animate-spin" /> : null}
                  {t('saveConfig')}
                </Button>
              </div>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
