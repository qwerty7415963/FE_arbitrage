'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTimeUtc } from '@/lib/trader-format';
import { strategyModeLabelKey } from '@/lib/strategy-bot';
import { StrategyStatusBadge } from '@/components/shared/strategy-bot/status-badges';
import type { StrategySummary } from '@/types/strategy-bot';

export function StrategyListTable({ items }: { items: StrategySummary[] }) {
  const t = useTranslations('strategyBot');

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('colName')}</TableHead>
          <TableHead>{t('colSymbol')}</TableHead>
          <TableHead>{t('colStatus')}</TableHead>
          <TableHead>{t('colMode')}</TableHead>
          <TableHead>{t('colArtifact')}</TableHead>
          <TableHead>{t('colUpdated')}</TableHead>
          <TableHead className="text-right">{t('colActions')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell className="max-w-64">
              <Link
                href={`/strategy-bot/${item.id}`}
                className="text-foreground hover:text-primary-text font-medium hover:underline"
              >
                {item.name}
              </Link>
            </TableCell>
            <TableCell className="font-mono text-xs">{item.symbol}</TableCell>
            <TableCell>
              <StrategyStatusBadge status={item.status} />
            </TableCell>
            <TableCell className="text-muted-foreground text-xs">
              {t(strategyModeLabelKey(item.mode))}
            </TableCell>
            <TableCell className="font-mono text-xs">
              {item.artifact_id ? item.artifact_id.slice(0, 8) : '—'}
            </TableCell>
            <TableCell className="text-muted-foreground text-xs">
              {formatDateTimeUtc(item.updated_at) ?? '—'}
            </TableCell>
            <TableCell className="text-right">
              <Link
                href={`/strategy-bot/${item.id}`}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                {t('open')}
              </Link>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
