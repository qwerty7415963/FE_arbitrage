'use client';

import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import * as adminService from '@/services/admin';
import { useTranslations } from 'next-intl';

export default function AdminOverviewPage() {
  const t = useTranslations('admin');
  const healthQuery = useQuery({
    queryKey: ['admin', 'health'],
    queryFn: () => adminService.getHealth(),
  });
  const realtimeQuery = useQuery({
    queryKey: ['admin', 'realtime'],
    queryFn: () => adminService.getRealtimeStatus(),
  });
  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.getSettings(),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t('overviewTitle')} description={t('overviewDescription')} />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold">{t('health')}</h2>
          {healthQuery.isLoading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : healthQuery.error ? (
            <ErrorState message={String(healthQuery.error)} onRetry={() => healthQuery.refetch()} />
          ) : (
            <div className="mt-2 flex items-center gap-2">
              <StatusBadge
                severity={
                  healthQuery.data?.status === 'ok' || healthQuery.data?.status === 'healthy'
                    ? 'success'
                    : 'neutral'
                }
              >
                {healthQuery.data?.status ?? 'unknown'}
              </StatusBadge>
            </div>
          )}
        </div>
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold">{t('realtime')}</h2>
          {realtimeQuery.isLoading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : realtimeQuery.error ? (
            <ErrorState
              message={String(realtimeQuery.error)}
              onRetry={() => realtimeQuery.refetch()}
            />
          ) : (
            <div className="mt-2">
              <StatusBadge severity={realtimeQuery.data?.connected ? 'success' : 'warning'}>
                {realtimeQuery.data?.status ??
                  (realtimeQuery.data?.connected ? 'connected' : 'disconnected')}
              </StatusBadge>
            </div>
          )}
        </div>
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold">{t('configSummary')}</h2>
          {settingsQuery.isLoading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : settingsQuery.error ? (
            <ErrorState
              message={String(settingsQuery.error)}
              onRetry={() => settingsQuery.refetch()}
            />
          ) : settingsQuery.data ? (
            <ul className="mt-2 space-y-1 text-sm">
              <li>Max wallets: {settingsQuery.data.max_wallets_per_user}</li>
              <li>Perp dexes: {settingsQuery.data.perp_dexes.join(', ') || 'default'}</li>
              <li>Snapshot interval: {settingsQuery.data.overview_snapshot_interval_seconds}s</li>
            </ul>
          ) : (
            <EmptyState title={t('noData')} />
          )}
        </div>
      </div>
    </div>
  );
}
