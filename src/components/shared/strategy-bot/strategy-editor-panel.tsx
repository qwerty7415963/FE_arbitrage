'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2Icon, SaveIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { useStrategyBotErrorText, useUpdateStrategy } from '@/hooks/use-strategy-bot';
import { ApiError } from '@/infrastructure/api-client';
import { paramsToRows, rowsToParams, type ParamRow, type ParamRowError } from '@/lib/strategy-bot';
import { MonacoSourceEditor } from './monaco-source-editor';
import { ParamsEditor } from './params-editor';
import type { StrategyDetail, StrategyParams } from '@/types/strategy-bot';

function paramsEqual(a: StrategyParams, b: StrategyParams): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && a[key] === b[key]);
}

export function StrategyEditorPanel({ strategy }: { strategy: StrategyDetail }) {
  const t = useTranslations('strategyBot');
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  const update = useUpdateStrategy();

  const [loadedId, setLoadedId] = useState(strategy.id);
  const [name, setName] = useState(strategy.name);
  const [symbol, setSymbol] = useState(strategy.symbol);
  const [source, setSource] = useState(strategy.source);
  const [paramRows, setParamRows] = useState<ParamRow[]>(() => paramsToRows(strategy.params));
  const [paramErrors, setParamErrors] = useState<Record<number, ParamRowError>>({});
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    symbol?: string;
    source?: string;
  }>({});
  const [saveError, setSaveError] = useState<{ message: string; detail?: string } | null>(null);

  if (strategy.id !== loadedId) {
    setLoadedId(strategy.id);
    setName(strategy.name);
    setSymbol(strategy.symbol);
    setSource(strategy.source);
    setParamRows(paramsToRows(strategy.params));
    setParamErrors({});
    setFieldErrors({});
    setSaveError(null);
  }

  const converted = useMemo(() => rowsToParams(paramRows), [paramRows]);
  const dirty =
    name !== strategy.name ||
    symbol !== strategy.symbol ||
    source !== strategy.source ||
    !paramsEqual(converted.params, strategy.params ?? {});

  function applyDetail(detail: StrategyDetail) {
    setName(detail.name);
    setSymbol(detail.symbol);
    setSource(detail.source);
    setParamRows(paramsToRows(detail.params));
    setParamErrors({});
    setFieldErrors({});
  }

  async function handleSave() {
    setSaveError(null);
    const nextFieldErrors: { name?: string; symbol?: string; source?: string } = {};
    if (!name.trim()) nextFieldErrors.name = 'validationName';
    if (!symbol.trim()) nextFieldErrors.symbol = 'validationSymbol';
    if (!source.trim()) nextFieldErrors.source = 'validationSource';
    const { params, errors: nextParamErrors } = rowsToParams(paramRows);
    setFieldErrors(nextFieldErrors);
    setParamErrors(nextParamErrors);
    if (Object.keys(nextFieldErrors).length > 0 || Object.keys(nextParamErrors).length > 0) {
      return;
    }
    try {
      const detail = await update.mutateAsync({
        id: strategy.id,
        input: {
          name: name.trim(),
          symbol: symbol.trim(),
          source,
          params,
        },
      });
      applyDetail(detail);
      toast.showSuccess(t('savedToast'));
    } catch (err) {
      const message = errorText(err);
      const detail =
        err instanceof ApiError && err.message && err.message !== message ? err.message : undefined;
      setSaveError({ message, detail });
    }
  }

  return (
    <section className="border-border-subtle flex flex-col gap-4 border-t pt-4">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{t('editorTitle')}</h2>
        <p className="text-muted-foreground mt-0.5 text-xs">{t('editorHint')}</p>
      </div>

      {saveError ? (
        <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
          <p>{saveError.message}</p>
          {saveError.detail ? (
            <p className="mt-1 font-mono text-xs break-words">{saveError.detail}</p>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="strategy-name">{t('fieldName')}</Label>
          <Input
            id="strategy-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('fieldNamePlaceholder')}
            aria-invalid={Boolean(fieldErrors.name)}
            autoComplete="off"
          />
          {fieldErrors.name ? (
            <p className="text-danger text-xs" role="alert">
              {t(fieldErrors.name)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="strategy-symbol">{t('fieldSymbol')}</Label>
          <Input
            id="strategy-symbol"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
            placeholder={t('fieldSymbolPlaceholder')}
            aria-invalid={Boolean(fieldErrors.symbol)}
            autoComplete="off"
          />
          {fieldErrors.symbol ? (
            <p className="text-danger text-xs" role="alert">
              {t(fieldErrors.symbol)}
            </p>
          ) : null}
        </div>
      </div>

      <ParamsEditor
        rows={paramRows}
        onChange={(rows) => {
          setParamRows(rows);
          setParamErrors({});
        }}
        errors={paramErrors}
        disabled={update.isPending}
      />

      <div className="flex flex-col gap-2">
        <Label htmlFor="strategy-source">{t('sourceLabel')}</Label>
        <MonacoSourceEditor
          id="strategy-source"
          value={source}
          onChange={setSource}
          ariaLabel={t('sourceLabel')}
          readOnly={update.isPending}
          height={440}
        />
        {fieldErrors.source ? (
          <p className="text-danger text-xs" role="alert">
            {t(fieldErrors.source)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void handleSave()} disabled={update.isPending || !dirty}>
          {update.isPending ? (
            <Loader2Icon className="mr-1 size-4 animate-spin" />
          ) : (
            <SaveIcon className="mr-1 size-4" />
          )}
          {update.isPending ? t('savingStrategy') : t('saveStrategy')}
        </Button>
        {dirty ? (
          <span className="text-warning text-xs" role="status">
            {t('dirtyNotice')}
          </span>
        ) : null}
      </div>
    </section>
  );
}
