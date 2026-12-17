'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2Icon, ShieldIcon } from 'lucide-react';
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
import { useUpdateCopyRisk } from '@/hooks/use-copy-trade';
import { formatDecimal, formatUsd } from '@/lib/trader-format';
import type { AccountRisk, CopyPausedBy } from '@/types/copy-trade';

function limitText(value: number | null, suffix: string): string {
  return value != null && value > 0 ? `${formatDecimal(value) ?? value}${suffix}` : '—';
}

function pauseKey(paused: CopyPausedBy | null): string {
  switch (paused) {
    case 'daily_loss':
      return 'riskPausedDaily';
    case 'drawdown':
      return 'riskPausedDrawdown';
    case 'manual':
      return 'riskPausedManual';
    default:
      return 'riskPausedManual';
  }
}

export function RiskPanel({
  accountId,
  risk,
  isLoading,
}: {
  accountId: string;
  risk: AccountRisk | undefined;
  isLoading: boolean;
}) {
  const t = useTranslations('copyTrade');
  const [open, setOpen] = useState(false);
  const updateRisk = useUpdateCopyRisk();

  async function resume() {
    await updateRisk.mutateAsync({ id: accountId, patch: { paused_by: '' } });
  }

  return (
    <section className="border-border-subtle flex flex-col gap-3 border-t pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldIcon className="text-muted-foreground size-4" aria-hidden />
          <h2 className="text-sm font-semibold tracking-tight">{t('riskTitle')}</h2>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)} disabled={isLoading}>
          {t('configureRisk')}
        </Button>
      </div>

      {isLoading ? (
        <div className="bg-muted h-16 animate-pulse rounded-md" role="status" />
      ) : !risk?.enabled ? (
        <p className="text-muted-foreground text-sm">{t('riskDisabledHint')}</p>
      ) : (
        <>
          {risk.paused_by ? (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
              <span className="font-medium">{t(pauseKey(risk.paused_by))}</span>
              <Button
                variant="link"
                size="sm"
                className="ml-2 h-auto p-0"
                onClick={() => void resume()}
                disabled={updateRisk.isPending}
              >
                {t('resumeRisk')}
              </Button>
            </div>
          ) : null}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground text-xs">{t('riskExposure')}</dt>
              <dd className="tabular-nums">{limitText(risk.max_exposure_pct, '%')}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">{t('riskCoin')}</dt>
              <dd className="tabular-nums">{limitText(risk.max_coin_notional_pct, '%')}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">{t('riskMaxPositions')}</dt>
              <dd className="tabular-nums">{risk.max_open_positions ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">{t('riskDaily')}</dt>
              <dd className="tabular-nums">{limitText(risk.daily_loss_pct, '%')}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">{t('riskDrawdown')}</dt>
              <dd className="tabular-nums">{limitText(risk.drawdown_pct, '%')}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">{t('riskPeak')}</dt>
              <dd className="tabular-nums">{formatUsd(risk.peak_equity) ?? '—'}</dd>
            </div>
          </dl>
        </>
      )}

      {open ? (
        <RiskDialog open={open} onOpenChange={setOpen} accountId={accountId} risk={risk} />
      ) : null}
    </section>
  );
}

function RiskDialog({
  open,
  onOpenChange,
  accountId,
  risk,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: string;
  risk: AccountRisk | undefined;
}) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const updateRisk = useUpdateCopyRisk();
  const [enabled, setEnabled] = useState(risk?.enabled ?? true);
  const [exposure, setExposure] = useState(
    risk?.max_exposure_pct != null ? String(risk.max_exposure_pct) : '200',
  );
  const [coin, setCoin] = useState(
    risk?.max_coin_notional_pct != null ? String(risk.max_coin_notional_pct) : '25',
  );
  const [positions, setPositions] = useState(
    risk?.max_open_positions != null ? String(risk.max_open_positions) : '10',
  );
  const [daily, setDaily] = useState(
    risk?.daily_loss_pct != null ? String(risk.daily_loss_pct) : '5',
  );
  const [drawdown, setDrawdown] = useState(
    risk?.drawdown_pct != null ? String(risk.drawdown_pct) : '20',
  );
  const [error, setError] = useState<string | null>(null);

  function numberOrZero(value: string): number {
    if (value.trim() === '') return 0;
    return Number(value);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const values = {
      max_exposure_pct: numberOrZero(exposure),
      max_coin_notional_pct: numberOrZero(coin),
      max_open_positions: Math.trunc(numberOrZero(positions)),
      daily_loss_pct: numberOrZero(daily),
      drawdown_pct: numberOrZero(drawdown),
    };
    if (Object.values(values).some((value) => !Number.isFinite(value) || value < 0)) {
      setError(t('riskValidation'));
      return;
    }
    if (
      values.max_exposure_pct > 1000 ||
      values.max_coin_notional_pct > 1000 ||
      values.max_open_positions > 1000 ||
      values.daily_loss_pct > 100 ||
      values.drawdown_pct > 100
    ) {
      setError(t('riskRangeError'));
      return;
    }
    try {
      await updateRisk.mutateAsync({ id: accountId, patch: { enabled, ...values } });
      onOpenChange(false);
    } catch {
      // The mutation hook surfaces the API error as a toast.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('riskDialogTitle')}</DialogTitle>
          <DialogDescription>{t('riskDialogSubtitle')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error ? (
            <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
              {error}
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">{t('riskEnabled')}</p>
              <p className="text-muted-foreground text-xs">{t('riskEnabledHint')}</p>
            </div>
            <Button
              type="button"
              variant={enabled ? 'default' : 'outline'}
              size="sm"
              aria-pressed={enabled}
              onClick={() => setEnabled((value) => !value)}
            >
              {enabled ? t('hedgeOn') : t('hedgeOff')}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              id="risk-exposure"
              label={t('riskExposure')}
              value={exposure}
              onChange={setExposure}
              suffix="%"
            />
            <Field
              id="risk-coin"
              label={t('riskCoin')}
              value={coin}
              onChange={setCoin}
              suffix="%"
            />
            <Field
              id="risk-positions"
              label={t('riskMaxPositions')}
              value={positions}
              onChange={setPositions}
              step="1"
            />
            <Field
              id="risk-daily"
              label={t('riskDaily')}
              value={daily}
              onChange={setDaily}
              suffix="%"
            />
            <Field
              id="risk-drawdown"
              label={t('riskDrawdown')}
              value={drawdown}
              onChange={setDrawdown}
              suffix="%"
            />
          </div>
          <p className="text-muted-foreground text-xs">{t('riskClearHint')}</p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={updateRisk.isPending}
            >
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={updateRisk.isPending}>
              {updateRisk.isPending ? <Loader2Icon className="mr-2 size-4 animate-spin" /> : null}
              {t('saveChanges')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  suffix,
  step = 'any',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
  step?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {suffix ? <span className="text-muted-foreground ml-1 text-xs">{suffix}</span> : null}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
