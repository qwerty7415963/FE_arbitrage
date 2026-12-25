'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2Icon, PlayIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { useStartSession, useStrategyBotErrorText } from '@/hooks/use-strategy-bot';
import { ApiError } from '@/infrastructure/api-client';
import {
  buildStartSessionInput,
  type FormErrors,
  type StartSessionField,
  type StartSessionFormValues,
} from '@/lib/strategy-bot';
import { STRATEGY_MODES, type SessionDetail } from '@/types/strategy-bot';

interface StartSessionFormProps {
  strategyId: string;
  artifactReady: boolean;
  onStarted?: (session: SessionDetail) => void;
}

const INITIAL_VALUES: StartSessionFormValues = {
  mode: 'PAPER',
  venue_id: '',
  instrument_id: '',
  venue_account_id: '',
};

export function StartSessionForm({ strategyId, artifactReady, onStarted }: StartSessionFormProps) {
  const t = useTranslations('strategyBot');
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  const startSession = useStartSession();
  const [values, setValues] = useState<StartSessionFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors<StartSessionField>>({});
  const [submitError, setSubmitError] = useState<{ message: string; detail?: string } | null>(null);

  function setField(field: StartSessionField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    const { input, errors: nextErrors } = buildStartSessionInput(values);
    if (!input) {
      setErrors(nextErrors);
      return;
    }
    try {
      const session = await startSession.mutateAsync({ strategyId, input });
      toast.showSuccess(t('sessionStartedToast'));
      onStarted?.(session);
    } catch (err) {
      const message = errorText(err);
      const detail =
        err instanceof ApiError && err.message && err.message !== message ? err.message : undefined;
      setSubmitError({ message, detail });
    }
  }

  const isLive = values.mode.trim().toUpperCase() !== 'PAPER';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {!artifactReady ? (
        <p className="text-muted-foreground rounded-md border border-dashed p-3 text-sm">
          {t('sessionNeedsArtifact')}
        </p>
      ) : null}

      {submitError ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          <p>{submitError.message}</p>
          {submitError.detail ? (
            <p className="mt-1 font-mono text-xs break-words">{submitError.detail}</p>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="session-mode">{t('fieldMode')}</Label>
          <select
            id="session-mode"
            value={values.mode}
            onChange={(event) => setField('mode', event.target.value)}
            className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-2"
          >
            {STRATEGY_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {t(
                  mode === 'PAPER'
                    ? 'modePaper'
                    : mode === 'LIVE_MANUAL'
                      ? 'modeLiveManual'
                      : 'modeLiveAuto',
                )}
              </option>
            ))}
          </select>
          {errors.mode ? (
            <p className="text-danger text-xs" role="alert">
              {t(errors.mode)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="session-venue-id">{t('fieldVenueId')}</Label>
          <Input
            id="session-venue-id"
            value={values.venue_id}
            onChange={(event) => setField('venue_id', event.target.value)}
            placeholder={t('venueIdPlaceholder')}
            aria-invalid={Boolean(errors.venue_id)}
            autoComplete="off"
          />
          {errors.venue_id ? (
            <p className="text-danger text-xs" role="alert">
              {t(errors.venue_id)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="session-instrument-id">{t('fieldInstrumentId')}</Label>
          <Input
            id="session-instrument-id"
            value={values.instrument_id}
            onChange={(event) => setField('instrument_id', event.target.value)}
            placeholder={t('instrumentIdPlaceholder')}
            aria-invalid={Boolean(errors.instrument_id)}
            autoComplete="off"
          />
          {errors.instrument_id ? (
            <p className="text-danger text-xs" role="alert">
              {t(errors.instrument_id)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="session-venue-account-id">
            {t('fieldVenueAccountId')}
            <span className="text-muted-foreground text-xs font-normal">
              {isLive ? t('venueAccountRequired') : t('venueAccountOptional')}
            </span>
          </Label>
          <Input
            id="session-venue-account-id"
            value={values.venue_account_id}
            onChange={(event) => setField('venue_account_id', event.target.value)}
            placeholder={t('venueAccountIdPlaceholder')}
            aria-invalid={Boolean(errors.venue_account_id)}
            aria-required={isLive}
            autoComplete="off"
          />
          {errors.venue_account_id ? (
            <p className="text-danger text-xs" role="alert">
              {t(errors.venue_account_id)}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={!artifactReady || startSession.isPending}>
          {startSession.isPending ? (
            <Loader2Icon className="mr-1 size-4 animate-spin" />
          ) : (
            <PlayIcon className="mr-1 size-4" />
          )}
          {startSession.isPending ? t('sessionStarting') : t('sessionStart')}
        </Button>
      </div>
    </form>
  );
}
