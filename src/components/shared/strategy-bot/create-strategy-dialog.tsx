'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2Icon } from 'lucide-react';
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
import { useCreateStrategy, useStrategyBotErrorText } from '@/hooks/use-strategy-bot';
import { DEFAULT_STRATEGY_SOURCE } from '@/lib/strategy-bot';
import { useAuthStore } from '@/lib/stores/auth';
import type { StrategyDetail } from '@/types/strategy-bot';

interface CreateStrategyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (detail: StrategyDetail) => void;
}

export function CreateStrategyDialog({ open, onOpenChange, onCreated }: CreateStrategyDialogProps) {
  const t = useTranslations('strategyBot');
  const tc = useTranslations('common');
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  const createStrategy = useCreateStrategy();
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [source, setSource] = useState(DEFAULT_STRATEGY_SOURCE);
  const [errors, setErrors] = useState<{
    name?: string;
    symbol?: string;
    source?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  function reset() {
    setName('');
    setSymbol('');
    setSource(DEFAULT_STRATEGY_SOURCE);
    setErrors({});
    setSubmitError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    if (!useAuthStore.getState().requireAuth()) return;

    const nextErrors: { name?: string; symbol?: string; source?: string } = {};
    if (!name.trim()) nextErrors.name = 'validationName';
    if (!symbol.trim()) nextErrors.symbol = 'validationSymbol';
    if (!source.trim()) nextErrors.source = 'validationSource';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      const detail = await createStrategy.mutateAsync({
        name: name.trim(),
        symbol: symbol.trim(),
        source,
      });
      toast.showSuccess(t('createSuccess'));
      onCreated?.(detail);
      onOpenChange(false);
      reset();
    } catch (err) {
      setSubmitError(errorText(err));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('createTitle')}</DialogTitle>
          <DialogDescription>{t('createSubtitle')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {submitError ? (
            <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
              {submitError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="create-strategy-name">{t('fieldName')}</Label>
              <Input
                id="create-strategy-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('fieldNamePlaceholder')}
                aria-invalid={Boolean(errors.name)}
                autoComplete="off"
              />
              {errors.name ? (
                <p className="text-danger text-xs" role="alert">
                  {t(errors.name)}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="create-strategy-symbol">{t('fieldSymbol')}</Label>
              <Input
                id="create-strategy-symbol"
                value={symbol}
                onChange={(event) => setSymbol(event.target.value)}
                placeholder={t('fieldSymbolPlaceholder')}
                aria-invalid={Boolean(errors.symbol)}
                autoComplete="off"
              />
              {errors.symbol ? (
                <p className="text-danger text-xs" role="alert">
                  {t(errors.symbol)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="create-strategy-source">{t('fieldSource')}</Label>
            <textarea
              id="create-strategy-source"
              value={source}
              onChange={(event) => setSource(event.target.value)}
              spellCheck={false}
              rows={10}
              aria-invalid={Boolean(errors.source)}
              className="border-border-strong bg-surface text-text-primary focus-visible:border-focus-ring w-full resize-y rounded-lg border p-3 font-mono text-xs leading-5 outline-none focus-visible:ring-2"
            />
            <p className="text-muted-foreground text-xs">{t('sourceHint')}</p>
            {errors.source ? (
              <p className="text-danger text-xs" role="alert">
                {t(errors.source)}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={createStrategy.isPending}
            >
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={createStrategy.isPending}>
              {createStrategy.isPending ? (
                <Loader2Icon className="mr-1 size-4 animate-spin" />
              ) : null}
              {t('createSubmit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
