'use client';

import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/shared/status-badge';
import {
  runStatusLabelKey,
  runStatusSeverity,
  sessionStatusLabelKey,
  sessionStatusSeverity,
  strategyStatusLabelKey,
  strategyStatusSeverity,
} from '@/lib/strategy-bot';
import type { BacktestRunStatus, SessionStatus, StrategyStatus } from '@/types/strategy-bot';

export function StrategyStatusBadge({ status }: { status: StrategyStatus | string }) {
  const t = useTranslations('strategyBot');
  return (
    <StatusBadge severity={strategyStatusSeverity(status)}>
      {t(strategyStatusLabelKey(status))}
    </StatusBadge>
  );
}

export function BacktestStatusBadge({ status }: { status: BacktestRunStatus | string }) {
  const t = useTranslations('strategyBot');
  return (
    <StatusBadge severity={runStatusSeverity(status)}>{t(runStatusLabelKey(status))}</StatusBadge>
  );
}

export function SessionStatusBadge({ status }: { status: SessionStatus | string }) {
  const t = useTranslations('strategyBot');
  return (
    <StatusBadge severity={sessionStatusSeverity(status)}>
      {t(sessionStatusLabelKey(status))}
    </StatusBadge>
  );
}
