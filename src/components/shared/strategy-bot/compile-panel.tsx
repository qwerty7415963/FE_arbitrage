'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CodeIcon, Loader2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useCompileStrategy, useStrategyBotErrorText } from '@/hooks/use-strategy-bot';
import { ApiError } from '@/infrastructure/api-client';
import { formatDateTimeUtc } from '@/lib/trader-format';
import type { StrategyDetail } from '@/types/strategy-bot';

export function CompilePanel({ strategy }: { strategy: StrategyDetail }) {
  const t = useTranslations('strategyBot');
  const toast = useToast();
  const errorText = useStrategyBotErrorText();
  const compile = useCompileStrategy();
  const [compileError, setCompileError] = useState<{
    title: string;
    detail?: string;
  } | null>(null);
  const artifact = strategy.artifact;

  async function handleCompile() {
    setCompileError(null);
    try {
      await compile.mutateAsync(strategy.id);
      toast.showSuccess(t('compileSuccess'));
    } catch (err) {
      const message = errorText(err);
      const detail =
        err instanceof ApiError && err.message && err.message !== message ? err.message : undefined;
      if (err instanceof ApiError && err.code === 'BOT-002') {
        setCompileError({ title: t('compileErrorTitle'), detail: detail ?? err.message });
      } else if (err instanceof ApiError && err.code === 'BOT-003') {
        setCompileError({
          title: t('compileBackendUnavailable'),
          detail: detail ?? err.message,
        });
      } else {
        setCompileError({ title: message, detail });
      }
    }
  }

  return (
    <section className="border-border-subtle flex flex-col gap-3 border-t pt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">{t('compileTitle')}</h2>
          <p className="text-muted-foreground mt-0.5 text-xs">{t('compileHint')}</p>
        </div>
        <Button onClick={() => void handleCompile()} disabled={compile.isPending}>
          {compile.isPending ? (
            <Loader2Icon className="mr-1 size-4 animate-spin" />
          ) : (
            <CodeIcon className="mr-1 size-4" />
          )}
          {compile.isPending ? t('compiling') : t('compileButton')}
        </Button>
      </div>

      {compileError ? (
        <div
          className="bg-danger-subtle text-danger flex flex-col gap-1 rounded-md p-3 text-sm"
          role="alert"
        >
          <p className="font-medium">{compileError.title}</p>
          {compileError.detail ? (
            <pre className="font-mono text-xs break-words whitespace-pre-wrap">
              {compileError.detail}
            </pre>
          ) : null}
        </div>
      ) : null}

      <div className="bg-surface border-border-subtle rounded-lg border p-3">
        <h3 className="text-xs font-semibold tracking-tight">{t('artifactTitle')}</h3>
        {artifact ? (
          <dl className="mt-2 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-0.5 sm:col-span-2">
              <dt className="text-muted-foreground text-[11px]">{t('artifactSha')}</dt>
              <dd className="font-mono text-xs break-all">{artifact.sha256}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground text-[11px]">{t('artifactCompiler')}</dt>
              <dd className="tabular-nums">{artifact.compiler_version}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground text-[11px]">{t('artifactSchema')}</dt>
              <dd className="tabular-nums">{artifact.schema_version}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground text-[11px]">{t('artifactCreated')}</dt>
              <dd>{formatDateTimeUtc(artifact.created_at) ?? artifact.created_at}</dd>
            </div>
          </dl>
        ) : (
          <div className="mt-1">
            <p className="text-sm font-medium">{t('artifactNone')}</p>
            <p className="text-muted-foreground text-xs">{t('artifactNoneHint')}</p>
          </div>
        )}
      </div>
    </section>
  );
}
