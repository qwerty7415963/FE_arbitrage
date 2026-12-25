'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { FlaskConicalIcon, Loader2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useRunBacktest, useStrategyBotErrorText } from '@/hooks/use-strategy-bot';
import { ApiError } from '@/infrastructure/api-client';
import {
  buildBacktestRequest,
  defaultBacktestRange,
  type BacktestField,
  type BacktestFormValues,
  type FieldErrorKey,
  type FormErrors,
} from '@/lib/strategy-bot';
import { STRATEGY_TIMEFRAMES, type BacktestResult } from '@/types/strategy-bot';

interface BacktestFormProps {
  strategyId: string;
  defaultSymbol: string;
  artifactReady: boolean;
  onSuccess: (result: BacktestResult) => void;
}

function FieldError({ errorKey }: { errorKey?: FieldErrorKey }) {
  const t = useTranslations('strategyBot');
  if (!errorKey) return null;
  return (
    <p className="text-danger text-xs" role="alert">
      {t(errorKey)}
    </p>
  );
}

export function BacktestForm({
  strategyId,
  defaultSymbol,
  artifactReady,
  onSuccess,
}: BacktestFormProps) {
  const t = useTranslations('strategyBot');
  const errorText = useStrategyBotErrorText();
  const runBacktest = useRunBacktest();
  const [range] = useState(() => defaultBacktestRange());
  const [values, setValues] = useState<BacktestFormValues>({
    venue_id: '',
    instrument_id: '',
    symbol: defaultSymbol,
    timeframe: '1h',
    from: range.from,
    to: range.to,
    initial_equity: '10000',
    fee_model: 'venue',
    slippage_model: 'bps',
    slippage_bps: '',
  });
  const [errors, setErrors] = useState<FormErrors<BacktestField>>({});
  const [submitError, setSubmitError] = useState<{ message: string; detail?: string } | null>(null);

  function setField(field: BacktestField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    const { request, errors: nextErrors } = buildBacktestRequest(values);
    if (!request) {
      setErrors(nextErrors);
      return;
    }
    try {
      const result = await runBacktest.mutateAsync({ strategyId, input: request });
      onSuccess(result);
    } catch (err) {
      const message = errorText(err);
      const detail =
        err instanceof ApiError && err.message && err.message !== message ? err.message : undefined;
      setSubmitError({ message, detail });
    }
  }

  const firstError = Object.values(errors).find(Boolean);

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {!artifactReady ? (
        <p className="text-muted-foreground rounded-md border border-dashed p-3 text-sm">
          {t('backtestNeedsArtifact')}
        </p>
      ) : null}

      {firstError ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          {t('validationSummary')}
        </div>
      ) : null}

      {submitError ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          <p>{submitError.message}</p>
          {submitError.detail ? (
            <p className="mt-1 font-mono text-xs break-words">{submitError.detail}</p>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-venue-id">{t('fieldVenueId')}</Label>
          <Input
            id="backtest-venue-id"
            value={values.venue_id}
            onChange={(event) => setField('venue_id', event.target.value)}
            placeholder={t('venueIdPlaceholder')}
            aria-invalid={Boolean(errors.venue_id)}
            autoComplete="off"
          />
          <FieldError errorKey={errors.venue_id} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-instrument-id">{t('fieldInstrumentId')}</Label>
          <Input
            id="backtest-instrument-id"
            value={values.instrument_id}
            onChange={(event) => setField('instrument_id', event.target.value)}
            placeholder={t('instrumentIdPlaceholder')}
            aria-invalid={Boolean(errors.instrument_id)}
            autoComplete="off"
          />
          <FieldError errorKey={errors.instrument_id} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-symbol">{t('fieldSymbol')}</Label>
          <Input
            id="backtest-symbol"
            value={values.symbol}
            onChange={(event) => setField('symbol', event.target.value)}
            placeholder={t('symbolPlaceholder')}
            aria-invalid={Boolean(errors.symbol)}
            autoComplete="off"
          />
          <FieldError errorKey={errors.symbol} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-timeframe">{t('fieldTimeframe')}</Label>
          <select
            id="backtest-timeframe"
            value={values.timeframe}
            onChange={(event) => setField('timeframe', event.target.value)}
            aria-invalid={Boolean(errors.timeframe)}
            className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
          >
            {STRATEGY_TIMEFRAMES.map((timeframe) => (
              <option key={timeframe} value={timeframe}>
                {timeframe}
              </option>
            ))}
          </select>
          <FieldError errorKey={errors.timeframe} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-from">{t('fieldFrom')}</Label>
          <Input
            id="backtest-from"
            type="datetime-local"
            value={values.from}
            onChange={(event) => setField('from', event.target.value)}
            aria-invalid={Boolean(errors.from)}
          />
          <FieldError errorKey={errors.from} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-to">{t('fieldTo')}</Label>
          <Input
            id="backtest-to"
            type="datetime-local"
            value={values.to}
            onChange={(event) => setField('to', event.target.value)}
            aria-invalid={Boolean(errors.to)}
          />
          <FieldError errorKey={errors.to} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-initial-equity">{t('fieldInitialEquity')}</Label>
          <Input
            id="backtest-initial-equity"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={values.initial_equity}
            onChange={(event) => setField('initial_equity', event.target.value)}
            aria-invalid={Boolean(errors.initial_equity)}
          />
          <FieldError errorKey={errors.initial_equity} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-fee-model">{t('fieldFeeModel')}</Label>
          <select
            id="backtest-fee-model"
            value={values.fee_model}
            onChange={(event) => setField('fee_model', event.target.value)}
            className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
          >
            <option value="venue">{t('feeModelVenue')}</option>
          </select>
          <FieldError errorKey={errors.fee_model} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-slippage-model">{t('fieldSlippageModel')}</Label>
          <select
            id="backtest-slippage-model"
            value={values.slippage_model}
            onChange={(event) => setField('slippage_model', event.target.value)}
            className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
          >
            <option value="bps">{t('slippageModelBps')}</option>
          </select>
          <FieldError errorKey={errors.slippage_model} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="backtest-slippage-bps">{t('fieldSlippageBps')}</Label>
          <Input
            id="backtest-slippage-bps"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={values.slippage_bps}
            onChange={(event) => setField('slippage_bps', event.target.value)}
            placeholder={t('slippageBpsPlaceholder')}
            aria-invalid={Boolean(errors.slippage_bps)}
          />
          <p className="text-muted-foreground text-xs">{t('slippageBpsHint')}</p>
          <FieldError errorKey={errors.slippage_bps} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={!artifactReady || runBacktest.isPending}>
          {runBacktest.isPending ? (
            <Loader2Icon className="mr-1 size-4 animate-spin" />
          ) : (
            <FlaskConicalIcon className="mr-1 size-4" />
          )}
          {runBacktest.isPending ? t('runningBacktest') : t('runBacktest')}
        </Button>
      </div>
    </form>
  );
}
