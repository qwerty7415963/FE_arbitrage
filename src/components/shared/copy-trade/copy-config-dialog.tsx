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
import {
  useCopyAccounts,
  useCreateCopyConfig,
  useDeleteCopyConfig,
  useUpdateCopyConfig,
} from '@/hooks/use-copy-trade';
import { useAuthStore } from '@/lib/stores/auth';
import { sizingLabelKey, sizingSuffixKey, triggerLabelKey } from '@/lib/copy-trade';
import {
  COPY_SIZING_MODES,
  COPY_TRIGGER_MODES,
  type CopyConfig,
  type CopySizingMode,
  type CopyTriggerMode,
} from '@/types/copy-trade';

interface CopyConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  venue: string;
  wallet: string;
  existingConfig?: CopyConfig | null;
}

export function CopyConfigDialog({
  open,
  onOpenChange,
  venue,
  wallet,
  existingConfig,
}: CopyConfigDialogProps) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const toast = useToast();
  const accountsQ = useCopyAccounts();
  const createConfig = useCreateCopyConfig();
  const updateConfig = useUpdateCopyConfig();
  const deleteConfig = useDeleteCopyConfig();

  const accounts = accountsQ.data ?? [];
  const defaultAccountId = existingConfig?.paper_account_id ?? accounts[0]?.id ?? '';

  const [accountId, setAccountId] = useState(defaultAccountId);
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
  const [error, setError] = useState<string | null>(null);

  // Reset the draft each time the dialog opens (or the target config/account list changes).
  useEffect(() => {
    if (!open) return;
    // Reset the draft when the dialog opens; this mirrors the incoming config
    // rather than deriving it during render, which would fight user edits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAccountId(defaultAccountId);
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
    setError(null);
  }, [open, existingConfig, defaultAccountId]);

  const isSubmitting = createConfig.isPending || updateConfig.isPending || deleteConfig.isPending;
  const hasAccounts = accounts.length > 0;

  const valueHint = useMemo(
    () => `${t(sizingLabelKey(sizing))} · ${t(sizingSuffixKey(sizing))}`,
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
            trigger_mode: trigger,
            sizing_mode: sizing,
            sizing_value: parsedValue,
            max_notional_usd: parsedCap ?? 0,
            leverage_override: parsedLeverage,
          },
        });
      } else {
        await createConfig.mutateAsync({
          paper_account_id: accountId,
          venue,
          wallet_address: wallet.toLowerCase(),
          trigger_mode: trigger,
          sizing_mode: sizing,
          sizing_value: parsedValue,
          max_notional_usd: parsedCap ?? 0,
          leverage_override: parsedLeverage,
        });
      }
      toast.showSuccess(t('configSaved'));
      onOpenChange(false);
    } catch {
      // Mutation hook surfaces the API error as a toast.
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
          <DialogTitle>{t('copyDialogTitle')}</DialogTitle>
          <DialogDescription>{t('copyDialogSubtitle')}</DialogDescription>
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

            <div className="flex flex-col gap-2">
              <Label htmlFor="copy-target-account">{t('targetAccount')}</Label>
              <select
                id="copy-target-account"
                aria-label={t('targetAccount')}
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring focus-visible:ring-focus-ring/30 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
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
            </div>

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
              <div className="flex gap-2">
                {existingConfig && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleRemove}
                    disabled={isSubmitting}
                  >
                    {t('removeConfig')}
                  </Button>
                )}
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
                <Button type="submit" disabled={isSubmitting || !hasAccounts}>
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
