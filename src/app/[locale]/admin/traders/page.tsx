'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable } from '@/components/shared/data-table';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import * as adminService from '@/services/admin';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import type { WatchedMarket } from '@/types/admin';

export default function AdminTradersPage() {
  const t = useTranslations('admin');
  const toast = useToast();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['admin', 'watched-markets'],
    queryFn: () => adminService.listWatchedMarkets(),
  });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<WatchedMarket | null>(null);
  const [form, setForm] = useState({
    venue: '',
    market: '',
    enabled: true,
    sort_order: 0,
  });
  const [deleteTarget, setDeleteTarget] = useState<WatchedMarket | null>(null);

  const createMut = useMutation({
    mutationFn: () =>
      adminService.createWatchedMarket({
        venue: form.venue || undefined,
        market: form.market.trim().toUpperCase(),
        enabled: form.enabled,
        sort_order: form.sort_order,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'watched-markets'] });
      toast.showSuccess(t('saved'));
      setOpen(false);
    },
    onError: (e) => toast.showError(String(e)),
  });

  const updateMut = useMutation({
    mutationFn: () =>
      adminService.updateWatchedMarket(editing!.market, editing!.venue, {
        enabled: form.enabled,
        sort_order: form.sort_order,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'watched-markets'] });
      toast.showSuccess(t('saved'));
      setOpen(false);
      setEditing(null);
    },
    onError: (e) => toast.showError(String(e)),
  });

  const deleteMut = useMutation({
    mutationFn: () => adminService.deleteWatchedMarket(deleteTarget!.market, deleteTarget!.venue),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'watched-markets'] });
      toast.showSuccess(t('deleted'));
      setDeleteTarget(null);
    },
    onError: (e) => toast.showError(String(e)),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ venue: '', market: '', enabled: true, sort_order: 0 });
    setOpen(true);
  };

  const openEdit = (row: WatchedMarket) => {
    setEditing(row);
    setForm({
      venue: row.venue,
      market: row.market,
      enabled: row.enabled,
      sort_order: row.sort_order,
    });
    setOpen(true);
  };

  if (query.isLoading) return <div className="text-muted-foreground text-sm">Loading...</div>;
  if (query.error)
    return <ErrorState message={String(query.error)} onRetry={() => query.refetch()} />;

  const rows = query.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('watchedMarketsTitle')}
        description={t('watchedMarketsDescription')}
        actions={<Button onClick={openCreate}>{t('add')}</Button>}
      />
      {rows.length === 0 ? (
        <EmptyState title={t('noData')} />
      ) : (
        <DataTable<WatchedMarket>
          data={rows}
          getRowKey={(r) => `${r.venue}-${r.market}`}
          columns={[
            { key: 'venue', header: t('venue') },
            { key: 'market', header: t('market') },
            {
              key: 'enabled',
              header: t('enabled'),
              render: (r) => (r.enabled ? 'Yes' : 'No'),
            },
            { key: 'sort_order', header: t('sortOrder') },
            {
              key: 'actions',
              header: t('actions'),
              render: (r) => (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                    {t('edit')}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(r)}>
                    {t('delete')}
                  </Button>
                </div>
              ),
            },
          ]}
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? t('editWatchedMarket') : t('addWatchedMarket')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('venue')}</Label>
              <Input
                value={form.venue}
                disabled={!!editing}
                onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
                placeholder="hyperliquid"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('market')}</Label>
              <Input
                value={form.market}
                disabled={!!editing}
                onChange={(e) => setForm((f) => ({ ...f, market: e.target.value }))}
                placeholder="BTC"
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                checked={form.enabled}
                onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
              />
              <Label>{t('enabled')}</Label>
            </div>
            <div className="space-y-2">
              <Label>{t('sortOrder')}</Label>
              <Input
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => (editing ? updateMut.mutate() : createMut.mutate())}
              disabled={createMut.isPending || updateMut.isPending || !form.market.trim()}
            >
              {createMut.isPending || updateMut.isPending ? t('saving') : t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={t('deleteWatchedMarket')}
        description={deleteTarget ? `${deleteTarget.venue} / ${deleteTarget.market}` : ''}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => deleteMut.mutate()}
      />
    </div>
  );
}
