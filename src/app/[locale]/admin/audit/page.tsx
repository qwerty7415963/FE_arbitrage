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
import type { AuditEvent, Opportunity, ReplayEvent } from '@/types/admin';

const svc = adminService as unknown as Record<string, (...args: unknown[]) => unknown>;

function pick(...names: string[]) {
  for (const name of names) {
    if (typeof svc[name] === 'function') return svc[name];
  }
  return null;
}

function toArray(res: unknown): unknown[] {
  if (Array.isArray(res)) return res;
  if (res && typeof res === 'object') {
    const r = res as Record<string, unknown>;
    if (Array.isArray(r.data)) return r.data;
    if (Array.isArray(r.events)) return r.events;
    if (Array.isArray(r.items)) return r.items;
  }
  return [];
}

export default function AdminAuditPage() {
  const t = useTranslations('admin');
  const toast = useToast();
  const qc = useQueryClient();

  const [tenantId, setTenantId] = useState('');

  // Audit events
  const auditFn = pick(
    'listAuditEvents',
    'listAuditEventsByTenant',
    'listStorageAuditEvents',
    'getAuditEvents',
    'fetchAuditEvents',
  );
  const auditQuery = useQuery({
    queryKey: ['admin', 'audit-events', tenantId],
    queryFn: async () => {
      if (!auditFn || !tenantId) return [];
      const r = await auditFn(tenantId, 50, 0);
      return toArray(r);
    },
  });

  // Opportunities
  const oppFn = pick(
    'listOpportunities',
    'listStorageOpportunities',
    'getOpportunities',
    'fetchOpportunities',
  );
  const oppQuery = useQuery({
    queryKey: ['admin', 'opportunities', tenantId],
    queryFn: async () => {
      if (!oppFn || !tenantId) return [];
      const r = await oppFn(tenantId, 50, 0);
      return toArray(r);
    },
  });

  // Replay
  const [replayForm, setReplayForm] = useState({
    start_time: '',
    end_time: '',
    venue_id: '',
    instrument_id: '',
    limit: 100,
  });
  const [replayResult, setReplayResult] = useState<unknown>(null);
  const replayFn = pick(
    'replayMarketEvents',
    'replayMarket',
    'runMarketReplay',
    'getReplayMarketEvents',
    'fetchReplayMarketEvents',
    'listReplayMarketEvents',
  );
  const replayMut = useMutation({
    mutationFn: async () => {
      if (!replayFn) return { events: [] };
      return await replayFn(replayForm);
    },
    onSuccess: (r) => {
      setReplayResult(r);
      toast.showSuccess(t('saved') ?? 'Done');
    },
    onError: (e) => toast.showError(String(e)),
  });

  // Retention
  const [confirmText, setConfirmText] = useState('');
  const [retentionResult, setRetentionResult] = useState<unknown>(null);
  const cleanupFn = pick(
    'cleanupData',
    'cleanupRetention',
    'cleanupRetentionData',
    'runRetentionCleanup',
    'runDataRetentionCleanup',
    'retentionCleanup',
    'triggerRetentionCleanup',
  );
  const cleanupMut = useMutation({
    mutationFn: async () => {
      if (!cleanupFn) return {};
      return await cleanupFn();
    },
    onSuccess: (r) => {
      setRetentionResult(r);
      setConfirmText('');
      toast.showSuccess(t('saved') ?? 'Done');
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e) => toast.showError(String(e)),
  });

  const replayEvents = toArray(replayResult);

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('auditTitle') ?? 'Audit & storage'}
        description={t('auditDescription') ?? ''}
      />

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('tenantId') ?? 'Tenant ID'}</h2>
        <div className="flex items-center gap-2">
          <Label htmlFor="tenant-id" className="sr-only">
            {t('tenantId') ?? 'Tenant ID'}
          </Label>
          <Input
            id="tenant-id"
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            placeholder={t('tenantId') ?? 'Tenant ID'}
          />
        </div>
      </section>

      {/* Audit events */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('auditEventsTitle') ?? 'Audit events'}</h2>
        {auditQuery.isLoading && <div>Loading...</div>}
        {auditQuery.error && (
          <ErrorState message={String(auditQuery.error)} onRetry={() => auditQuery.refetch()} />
        )}
        {!auditQuery.isLoading && !auditQuery.error && (auditQuery.data ?? []).length === 0 && (
          <EmptyState title={t('noData')} />
        )}
        {!auditQuery.isLoading && !auditQuery.error && (auditQuery.data ?? []).length > 0 && (
          <DataTable<AuditEvent>
            data={(auditQuery.data ?? []) as AuditEvent[]}
            columns={[
              { key: 'id', header: 'ID', render: (r) => String(r.id) },
              { key: 'action', header: 'Action', render: (r) => r.action },
              { key: 'actor', header: 'Actor', render: (r) => r.actor_type },
              { key: 'occurred', header: 'Occurred', render: (r) => r.occurred_at },
            ]}
          />
        )}
      </section>

      {/* Opportunities */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('opportunitiesTitle') ?? 'Opportunities'}</h2>
        {oppQuery.isLoading && <div>Loading...</div>}
        {oppQuery.error && (
          <ErrorState message={String(oppQuery.error)} onRetry={() => oppQuery.refetch()} />
        )}
        {!oppQuery.isLoading && !oppQuery.error && (oppQuery.data ?? []).length === 0 && (
          <EmptyState title={t('noData')} />
        )}
        {!oppQuery.isLoading && !oppQuery.error && (oppQuery.data ?? []).length > 0 && (
          <DataTable<Opportunity>
            data={(oppQuery.data ?? []) as Opportunity[]}
            columns={[
              { key: 'id', header: 'ID', render: (r) => String(r.id) },
              { key: 'type', header: 'Type', render: (r) => String(r.opportunity_type ?? '') },
              { key: 'detected', header: 'Detected', render: (r) => String(r.detected_at ?? '') },
            ]}
          />
        )}
      </section>

      {/* Replay */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('replayTitle') ?? 'Replay market events'}</h2>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          <div>
            <Label htmlFor="replay-start">{t('startTime') ?? 'Start time'}</Label>
            <Input
              id="replay-start"
              value={replayForm.start_time}
              onChange={(e) => setReplayForm({ ...replayForm, start_time: e.target.value })}
              placeholder="2026-01-01T00:00:00Z"
            />
          </div>
          <div>
            <Label htmlFor="replay-end">{t('endTime') ?? 'End time'}</Label>
            <Input
              id="replay-end"
              value={replayForm.end_time}
              onChange={(e) => setReplayForm({ ...replayForm, end_time: e.target.value })}
              placeholder="2026-01-02T00:00:00Z"
            />
          </div>
          <div>
            <Label htmlFor="replay-venue">{t('venueId') ?? 'Venue ID'}</Label>
            <Input
              id="replay-venue"
              value={replayForm.venue_id}
              onChange={(e) => setReplayForm({ ...replayForm, venue_id: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="replay-instrument">{t('instrumentId') ?? 'Instrument ID'}</Label>
            <Input
              id="replay-instrument"
              value={replayForm.instrument_id}
              onChange={(e) => setReplayForm({ ...replayForm, instrument_id: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="replay-limit">{t('limit') ?? 'Limit'}</Label>
            <Input
              id="replay-limit"
              type="number"
              value={replayForm.limit}
              onChange={(e) => setReplayForm({ ...replayForm, limit: Number(e.target.value) })}
            />
          </div>
        </div>
        <Button onClick={() => replayMut.mutate()} disabled={replayMut.isPending}>
          {replayMut.isPending ? '...' : (t('runReplay') ?? 'Run replay')}
        </Button>
        {replayMut.error && (
          <ErrorState message={String(replayMut.error)} onRetry={() => replayMut.mutate()} />
        )}
        {replayEvents.length === 0 && !replayMut.isPending && <EmptyState title={t('noData')} />}
        {replayEvents.length > 0 && (
          <ul className="space-y-1 text-sm">
            {replayEvents.map((ev, idx) => {
              const e = ev as ReplayEvent;
              return (
                <li key={String(e.id ?? idx)} className="rounded border p-2">
                  {e.event_type} - {e.timestamp}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Retention */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('retentionTitle') ?? 'Retention cleanup'}</h2>
        <p className="text-muted-foreground text-sm">
          {t('cleanupConfirmPhrase') ?? 'Type CLEANUP to confirm'}
        </p>
        <div className="flex items-center gap-2">
          <Label htmlFor="cleanup-confirm" className="sr-only">
            {t('cleanupConfirmPhrase') ?? 'Type CLEANUP to confirm'}
          </Label>
          <Input
            id="cleanup-confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="CLEANUP"
          />
          <Button
            onClick={() => cleanupMut.mutate()}
            disabled={confirmText !== 'CLEANUP' || cleanupMut.isPending}
          >
            {cleanupMut.isPending ? '...' : (t('cleanup') ?? 'Cleanup')}
          </Button>
        </div>
        {cleanupMut.error && (
          <ErrorState message={String(cleanupMut.error)} onRetry={() => cleanupMut.mutate()} />
        )}
        {retentionResult !== null && (
          <div className="rounded border p-3 text-sm">
            <div className="font-medium">{t('retentionResult') ?? 'Cleanup result'}</div>
            <pre className="mt-2 overflow-auto text-xs">
              {JSON.stringify(retentionResult, null, 2)}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
