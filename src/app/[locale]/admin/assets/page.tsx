'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable } from '@/components/shared/data-table';
import * as adminService from '@/services/admin';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import type { AssetLogo } from '@/types/admin';

export default function AdminAssetsPage() {
  const t = useTranslations('admin');
  const toast = useToast();
  const qc = useQueryClient();

  const [status, setStatus] = useState('missing');
  const [limit, setLimit] = useState(20);
  const [offset, setOffset] = useState(0);

  const query = useQuery({
    queryKey: ['admin', 'asset-logos', status, limit, offset],
    queryFn: () => adminService.listAssetLogos({ status, limit, offset }),
  });

  const refreshMut = useMutation({
    mutationFn: (all: boolean) => adminService.refreshAssetLogos(all ? { all: true } : {}),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['admin', 'asset-logos'] });
      toast.showSuccess(`${t('refreshed')}: ${data.enqueued} enqueued, ${data.skipped} skipped`);
    },
    onError: (e) => toast.showError(String(e)),
  });

  if (query.isLoading) return <div className="text-muted-foreground text-sm">Loading...</div>;
  if (query.error)
    return <ErrorState message={String(query.error)} onRetry={() => query.refetch()} />;

  const rows = query.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('assetsTitle')}
        description={t('assetsDescription')}
        actions={
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => refreshMut.mutate(false)}
              disabled={refreshMut.isPending}
            >
              {refreshMut.isPending ? t('refreshing') : t('refresh')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => refreshMut.mutate(true)}
              disabled={refreshMut.isPending}
            >
              {t('refreshAll')}
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-2">
        <Label>{t('status')}</Label>
        <select
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setOffset(0);
          }}
        >
          <option value="missing">missing</option>
          <option value="error">error</option>
          <option value="pending">pending</option>
          <option value="found">found</option>
        </select>
        <Input
          type="number"
          className="w-20"
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState title={t('noData')} />
      ) : (
        <DataTable<AssetLogo>
          data={rows}
          getRowKey={(r) => r.id}
          columns={[
            { key: 'asset_id', header: t('assetId') },
            { key: 'provider', header: t('provider') },
            { key: 'status', header: t('status') },
            { key: 'url', header: t('url'), render: (r) => r.url ?? '' },
            { key: 'error', header: t('error'), render: (r) => r.error ?? '' },
          ]}
        />
      )}

      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={offset === 0}
          onClick={() => setOffset((o) => Math.max(0, o - limit))}
        >
          {t('prev')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={rows.length < limit}
          onClick={() => setOffset((o) => o + limit)}
        >
          {t('next')}
        </Button>
      </div>
    </div>
  );
}
