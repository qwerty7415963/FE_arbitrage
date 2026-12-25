'use client';

import { useTranslations } from 'next-intl';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ParamRow, ParamRowError } from '@/lib/strategy-bot';

interface ParamsEditorProps {
  rows: ParamRow[];
  onChange: (rows: ParamRow[]) => void;
  errors?: Record<number, ParamRowError>;
  disabled?: boolean;
}

const ERROR_KEY: Record<ParamRowError, string> = {
  emptyKey: 'validationParamKey',
  duplicateKey: 'validationParamDuplicate',
  invalidNumber: 'validationParamValue',
};

export function ParamsEditor({ rows, onChange, errors = {}, disabled }: ParamsEditorProps) {
  const t = useTranslations('strategyBot');

  function updateRow(index: number, patch: Partial<ParamRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function removeRow(index: number) {
    onChange(rows.filter((_, i) => i !== index));
  }

  function addRow() {
    onChange([...rows, { key: '', value: '' }]);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight">{t('paramsTitle')}</h3>
          <p className="text-muted-foreground text-xs">{t('paramsHint')}</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={addRow} disabled={disabled}>
          <PlusIcon className="mr-1 size-4" />
          {t('addParam')}
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="text-muted-foreground text-xs">{t('paramsEmpty')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row, index) => {
            const error = errors[index];
            const keyId = `strategy-param-key-${index}`;
            const valueId = `strategy-param-value-${index}`;
            return (
              <div key={index} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Label htmlFor={keyId} className="sr-only">
                    {t('paramKey')} {index + 1}
                  </Label>
                  <Input
                    id={keyId}
                    value={row.key}
                    onChange={(event) => updateRow(index, { key: event.target.value })}
                    placeholder={t('paramKey')}
                    aria-label={`${t('paramKey')} ${index + 1}`}
                    aria-invalid={error === 'emptyKey' || error === 'duplicateKey'}
                    disabled={disabled}
                    autoComplete="off"
                  />
                  <Label htmlFor={valueId} className="sr-only">
                    {t('paramValue')} {index + 1}
                  </Label>
                  <Input
                    id={valueId}
                    value={row.value}
                    onChange={(event) => updateRow(index, { value: event.target.value })}
                    placeholder={t('paramValue')}
                    aria-label={`${t('paramValue')} ${index + 1}`}
                    inputMode="decimal"
                    aria-invalid={error === 'invalidNumber'}
                    disabled={disabled}
                    autoComplete="off"
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => removeRow(index)}
                    disabled={disabled}
                    aria-label={`${t('removeParam')} ${index + 1}`}
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
                {error ? (
                  <p className="text-danger text-xs" role="alert">
                    {t(ERROR_KEY[error])}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
