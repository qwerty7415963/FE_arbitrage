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
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import * as adminService from '@/services/admin';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';
import type {
  Strategy,
  RiskPolicy,
  Execution,
  ReconciliationRun,
  ReconciliationItem,
} from '@/types/admin';

const svc = adminService;

export default function AdminEnginesPage() {
  const t = useTranslations('admin');
  const toast = useToast();
  const qc = useQueryClient();

  // Strategies
  const strategiesQuery = useQuery({
    queryKey: ['admin', 'strategies'],
    queryFn: async () => (await svc.listStrategies?.()) ?? [],
  });
  const [strategyForm, setStrategyForm] = useState({
    name: '',
    type: 'PRICE_ARBITRAGE',
    mode: 'PAPER',
  });
  const [editingStrategy, setEditingStrategy] = useState<Strategy | null>(null);
  const [showStrategyForm, setShowStrategyForm] = useState(false);
  const [deleteStrategy, setDeleteStrategy] = useState<Strategy | null>(null);
  const [selectedStrategy, setSelectedStrategy] = useState<Strategy | null>(null);
  const decisionsQuery = useQuery({
    queryKey: ['admin', 'strategy-decisions', selectedStrategy?.id],
    queryFn: async () =>
      selectedStrategy ? ((await svc.listStrategyDecisions?.(selectedStrategy.id)) ?? []) : [],
    enabled: !!selectedStrategy,
  });

  const createStrategyMut = useMutation({
    mutationFn: () =>
      svc.createStrategy?.(
        strategyForm as unknown as import('@/types/admin').CreateStrategyRequest,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'strategies'] });
      toast.showSuccess(t('saved'));
      setShowStrategyForm(false);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const updateStrategyMut = useMutation({
    mutationFn: () =>
      svc.updateStrategy?.(editingStrategy!.id, {
        name: strategyForm.name,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'strategies'] });
      toast.showSuccess(t('saved'));
      setShowStrategyForm(false);
      setEditingStrategy(null);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const deleteStrategyMut = useMutation({
    mutationFn: () => svc.deleteStrategy?.(deleteStrategy!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'strategies'] });
      toast.showSuccess(t('deleted'));
      setDeleteStrategy(null);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const startStrategyMut = useMutation({
    mutationFn: (id: string) => svc.startStrategy?.(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'strategies'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });
  const stopStrategyMut = useMutation({
    mutationFn: (id: string) => svc.stopStrategy?.(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'strategies'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });

  // Risk policies
  const riskQuery = useQuery({
    queryKey: ['admin', 'risk-policies'],
    queryFn: async () => (await svc.listRiskPolicies?.()) ?? [],
  });
  const killSwitchQuery = useQuery({
    queryKey: ['admin', 'kill-switch'],
    queryFn: async () => (await svc.getKillSwitch?.()) ?? { enabled: false },
  });
  const [riskForm, setRiskForm] = useState({
    name: '',
    policy_type: 'GLOBAL',
  });
  const [editingRisk, setEditingRisk] = useState<RiskPolicy | null>(null);
  const [showRiskForm, setShowRiskForm] = useState(false);
  const [deleteRisk, setDeleteRisk] = useState<RiskPolicy | null>(null);
  const [preTrade, setPreTrade] = useState({
    tenant_id: '',
    strategy_id: '',
    venue_account_id: '',
    instrument_id: '',
    side: 'BUY',
    quantity: 0,
    price: 0,
    notional: 0,
  });
  const [preTradeResult, setPreTradeResult] = useState<unknown>(null);

  const createRiskMut = useMutation({
    mutationFn: () =>
      svc.createRiskPolicy?.({
        name: riskForm.name,
        policy_type: riskForm.policy_type as import('@/types/admin').PolicyType,
        config: {} as import('@/types/admin').RiskConfig,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'risk-policies'] });
      toast.showSuccess(t('saved'));
      setShowRiskForm(false);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const updateRiskMut = useMutation({
    mutationFn: () => svc.updateRiskPolicy?.(editingRisk!.id, riskForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'risk-policies'] });
      toast.showSuccess(t('saved'));
      setShowRiskForm(false);
      setEditingRisk(null);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const deleteRiskMut = useMutation({
    mutationFn: () => svc.deleteRiskPolicy?.(deleteRisk!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'risk-policies'] });
      toast.showSuccess(t('deleted'));
      setDeleteRisk(null);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const enableKillMut = useMutation({
    mutationFn: () => svc.enableKillSwitch?.('manual'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'kill-switch'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });
  const disableKillMut = useMutation({
    mutationFn: () => svc.disableKillSwitch?.(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'kill-switch'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });
  const preTradeMut = useMutation({
    mutationFn: () => svc.preTradeCheck?.(preTrade),
    onSuccess: (res) => setPreTradeResult(res),
    onError: (e) => toast.showError(String(e)),
  });

  // Executions
  const executionsQuery = useQuery({
    queryKey: ['admin', 'executions'],
    queryFn: async () => (await svc.listExecutions?.()) ?? [],
  });
  const [selectedExecution, setSelectedExecution] = useState<Execution | null>(null);
  const legsQuery = useQuery({
    queryKey: ['admin', 'execution-legs', selectedExecution?.id],
    queryFn: async () =>
      selectedExecution ? ((await svc.listExecutionLegs?.(selectedExecution.id)) ?? []) : [],
    enabled: !!selectedExecution,
  });
  const fillsQuery = useQuery({
    queryKey: ['admin', 'execution-fills', selectedExecution?.id],
    queryFn: async () =>
      selectedExecution ? ((await svc.listExecutionFills?.(selectedExecution.id)) ?? []) : [],
    enabled: !!selectedExecution,
  });
  const submitExecMut = useMutation({
    mutationFn: (id: string) => svc.submitExecution?.(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'executions'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });
  const cancelExecMut = useMutation({
    mutationFn: (id: string) => svc.cancelExecution?.(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'executions'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });

  // Reconciliation
  const runsQuery = useQuery({
    queryKey: ['admin', 'reconciliation-runs'],
    queryFn: async () => (await svc.listReconciliationRuns?.()) ?? [],
  });
  const [selectedRun, setSelectedRun] = useState<ReconciliationRun | null>(null);
  const itemsQuery = useQuery({
    queryKey: ['admin', 'reconciliation-items', selectedRun?.id],
    queryFn: async () =>
      selectedRun ? ((await svc.listReconciliationItems?.(selectedRun.id)) ?? []) : [],
    enabled: !!selectedRun,
  });
  const [runForm, setRunForm] = useState({
    venue_account_id: '',
    trigger_source: 'MANUAL',
  });
  const createRunMut = useMutation({
    mutationFn: () =>
      svc.createReconciliationRun?.({
        venue_account_id: runForm.venue_account_id,
        trigger_source: runForm.trigger_source as import('@/types/admin').TriggerSource,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'reconciliation-runs'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });

  const renderSection = (title: string, content: React.ReactNode) => (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {content}
    </section>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('enginesTitle') ?? 'Engines'}
        description={t('enginesDescription') ?? ''}
      />

      {/* Strategies */}
      {renderSection(
        t('strategiesTitle') ?? 'Strategies',
        <>
          {strategiesQuery.isLoading && <div>Loading...</div>}
          {strategiesQuery.error && (
            <ErrorState
              message={String(strategiesQuery.error)}
              onRetry={() => strategiesQuery.refetch()}
            />
          )}
          {!strategiesQuery.isLoading &&
            !strategiesQuery.error &&
            (strategiesQuery.data ?? []).length === 0 && <EmptyState title={t('noData')} />}
          {!strategiesQuery.isLoading &&
            !strategiesQuery.error &&
            (strategiesQuery.data ?? []).length > 0 && (
              <DataTable<Strategy>
                data={strategiesQuery.data ?? []}
                columns={[
                  { key: 'name', header: 'Name', render: (r) => r.name },
                  { key: 'status', header: 'Status', render: (r) => r.status },
                  { key: 'mode', header: 'Mode', render: (r) => r.mode },
                  {
                    key: 'actions',
                    header: 'Actions',
                    render: (r) => (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => startStrategyMut.mutate(r.id)}>
                          Start
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => stopStrategyMut.mutate(r.id)}
                        >
                          Stop
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedStrategy(r);
                          }}
                        >
                          Decisions
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            )}
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setEditingStrategy(null);
                setStrategyForm({ name: '', type: 'PRICE_ARBITRAGE', mode: 'PAPER' });
                setShowStrategyForm(true);
              }}
            >
              {t('add') ?? 'Add'}
            </Button>
          </div>
          {showStrategyForm && (
            <div className="space-y-2 rounded border p-4">
              <Label>Name</Label>
              <Input
                value={strategyForm.name}
                onChange={(e) => setStrategyForm({ ...strategyForm, name: e.target.value })}
              />
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    editingStrategy ? updateStrategyMut.mutate() : createStrategyMut.mutate()
                  }
                >
                  {t('save') ?? 'Save'}
                </Button>
                <Button variant="outline" onClick={() => setShowStrategyForm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          {selectedStrategy && (
            <div className="rounded border p-4">
              <h3 className="font-medium">Decisions</h3>
              {(decisionsQuery.data ?? []).length === 0 ? (
                <EmptyState title={t('noData')} />
              ) : (
                <ul className="text-sm">
                  {(decisionsQuery.data ?? []).map(
                    (d: { id: string; action: string; status: string }) => (
                      <li key={d.id}>
                        {d.action} - {d.status}
                      </li>
                    ),
                  )}
                </ul>
              )}
            </div>
          )}
          <ConfirmDialog
            open={!!deleteStrategy}
            title={t('delete') ?? 'Delete'}
            description={deleteStrategy?.name ?? ''}
            onConfirm={() => deleteStrategy && deleteStrategyMut.mutate()}
            onOpenChange={(open) => {
              if (!open) setDeleteStrategy(null);
            }}
          />
        </>,
      )}

      {/* Risk */}
      {renderSection(
        t('riskTitle') ?? 'Risk',
        <>
          <div className="rounded border p-4">
            <div className="flex items-center justify-between">
              <span>Kill switch: {killSwitchQuery.data?.enabled ? 'ON' : 'OFF'}</span>
              <div className="flex gap-2">
                <Button onClick={() => enableKillMut.mutate()}>Enable</Button>
                <Button variant="outline" onClick={() => disableKillMut.mutate()}>
                  Disable
                </Button>
              </div>
            </div>
          </div>
          {riskQuery.isLoading && <div>Loading...</div>}
          {riskQuery.error && (
            <ErrorState message={String(riskQuery.error)} onRetry={() => riskQuery.refetch()} />
          )}
          {!riskQuery.isLoading && !riskQuery.error && (riskQuery.data ?? []).length === 0 && (
            <EmptyState title={t('noData')} />
          )}
          {!riskQuery.isLoading && !riskQuery.error && (riskQuery.data ?? []).length > 0 && (
            <DataTable<RiskPolicy>
              data={riskQuery.data ?? []}
              columns={[
                { key: 'name', header: 'Name', render: (r) => r.name },
                { key: 'type', header: 'Type', render: (r) => r.policy_type },
                { key: 'status', header: 'Status', render: (r) => r.status },
              ]}
            />
          )}
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setEditingRisk(null);
                setRiskForm({ name: '', policy_type: 'GLOBAL' });
                setShowRiskForm(true);
              }}
            >
              {t('add') ?? 'Add'}
            </Button>
          </div>
          {showRiskForm && (
            <div className="space-y-2 rounded border p-4">
              <Label>Name</Label>
              <Input
                value={riskForm.name}
                onChange={(e) => setRiskForm({ ...riskForm, name: e.target.value })}
              />
              <div className="flex gap-2">
                <Button
                  onClick={() => (editingRisk ? updateRiskMut.mutate() : createRiskMut.mutate())}
                >
                  {t('save') ?? 'Save'}
                </Button>
                <Button variant="outline" onClick={() => setShowRiskForm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          <div className="space-y-2 rounded border p-4">
            <h3 className="font-medium">Pre-trade check</h3>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="tenant_id"
                value={preTrade.tenant_id}
                onChange={(e) => setPreTrade({ ...preTrade, tenant_id: e.target.value })}
              />
              <Input
                placeholder="strategy_id"
                value={preTrade.strategy_id}
                onChange={(e) => setPreTrade({ ...preTrade, strategy_id: e.target.value })}
              />
              <Input
                placeholder="venue_account_id"
                value={preTrade.venue_account_id}
                onChange={(e) => setPreTrade({ ...preTrade, venue_account_id: e.target.value })}
              />
              <Input
                placeholder="instrument_id"
                value={preTrade.instrument_id}
                onChange={(e) => setPreTrade({ ...preTrade, instrument_id: e.target.value })}
              />
              <Input
                placeholder="quantity"
                type="number"
                value={preTrade.quantity}
                onChange={(e) => setPreTrade({ ...preTrade, quantity: Number(e.target.value) })}
              />
              <Input
                placeholder="price"
                type="number"
                value={preTrade.price}
                onChange={(e) => setPreTrade({ ...preTrade, price: Number(e.target.value) })}
              />
              <Input
                placeholder="notional"
                type="number"
                value={preTrade.notional}
                onChange={(e) => setPreTrade({ ...preTrade, notional: Number(e.target.value) })}
              />
            </div>
            <Button onClick={() => preTradeMut.mutate()}>Check</Button>
            {preTradeResult !== null && (
              <div className="text-sm">
                Result: {String((preTradeResult as { action?: unknown })?.action)}
              </div>
            )}
          </div>
          <ConfirmDialog
            open={!!deleteRisk}
            title={t('delete') ?? 'Delete'}
            description={deleteRisk?.name ?? ''}
            onConfirm={() => deleteRisk && deleteRiskMut.mutate()}
            onOpenChange={(open) => {
              if (!open) setDeleteRisk(null);
            }}
          />
        </>,
      )}

      {/* Executions */}
      {renderSection(
        t('executionsTitle') ?? 'Executions',
        <>
          {executionsQuery.isLoading && <div>Loading...</div>}
          {executionsQuery.error && (
            <ErrorState
              message={String(executionsQuery.error)}
              onRetry={() => executionsQuery.refetch()}
            />
          )}
          {!executionsQuery.isLoading &&
            !executionsQuery.error &&
            (executionsQuery.data ?? []).length === 0 && <EmptyState title={t('noData')} />}
          {!executionsQuery.isLoading &&
            !executionsQuery.error &&
            (executionsQuery.data ?? []).length > 0 && (
              <DataTable<Execution>
                data={executionsQuery.data ?? []}
                columns={[
                  { key: 'id', header: 'ID', render: (r) => r.id },
                  { key: 'status', header: 'Status', render: (r) => r.status },
                  { key: 'mode', header: 'Mode', render: (r) => r.execution_mode },
                  {
                    key: 'actions',
                    header: 'Actions',
                    render: (r) => (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => submitExecMut.mutate(r.id)}>
                          Submit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => cancelExecMut.mutate(r.id)}
                        >
                          Cancel
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setSelectedExecution(r)}>
                          Details
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            )}
          {selectedExecution && (
            <div className="space-y-2 rounded border p-4">
              <h3 className="font-medium">Legs</h3>
              {(legsQuery.data ?? []).length === 0 ? (
                <EmptyState title={t('noData')} />
              ) : (
                <ul className="text-sm">
                  {(legsQuery.data ?? []).map(
                    (l: { id: string; leg_index: number; status: string }) => (
                      <li key={l.id}>
                        {l.leg_index} - {l.status}
                      </li>
                    ),
                  )}
                </ul>
              )}
              <h3 className="font-medium">Fills</h3>
              {(fillsQuery.data ?? []).length === 0 ? (
                <EmptyState title={t('noData')} />
              ) : (
                <ul className="text-sm">
                  {(fillsQuery.data ?? []).map(
                    (f: { id: string; quantity: number; price: number }) => (
                      <li key={f.id}>
                        {f.quantity} @ {f.price}
                      </li>
                    ),
                  )}
                </ul>
              )}
            </div>
          )}
        </>,
      )}

      {/* Reconciliation */}
      {renderSection(
        t('reconciliationTitle') ?? 'Reconciliation',
        <>
          {runsQuery.isLoading && <div>Loading...</div>}
          {runsQuery.error && (
            <ErrorState message={String(runsQuery.error)} onRetry={() => runsQuery.refetch()} />
          )}
          {!runsQuery.isLoading && !runsQuery.error && (runsQuery.data ?? []).length === 0 && (
            <EmptyState title={t('noData')} />
          )}
          {!runsQuery.isLoading && !runsQuery.error && (runsQuery.data ?? []).length > 0 && (
            <DataTable<ReconciliationRun>
              data={runsQuery.data ?? []}
              columns={[
                { key: 'id', header: 'ID', render: (r) => r.id },
                { key: 'status', header: 'Status', render: (r) => r.status },
                { key: 'trigger', header: 'Trigger', render: (r) => r.trigger_source },
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (r) => (
                    <Button size="sm" variant="outline" onClick={() => setSelectedRun(r)}>
                      Items
                    </Button>
                  ),
                },
              ]}
            />
          )}
          <div className="space-y-2 rounded border p-4">
            <h3 className="font-medium">New run</h3>
            <Input
              placeholder="venue_account_id"
              value={runForm.venue_account_id}
              onChange={(e) => setRunForm({ ...runForm, venue_account_id: e.target.value })}
            />
            <Button onClick={() => createRunMut.mutate()}>Create run</Button>
          </div>
          {selectedRun && (
            <div className="rounded border p-4">
              <h3 className="font-medium">Items</h3>
              {(itemsQuery.data ?? []).length === 0 ? (
                <EmptyState title={t('noData')} />
              ) : (
                <ul className="text-sm">
                  {(itemsQuery.data ?? []).map(
                    (it: { id: string; entity_type: string; result: string }) => (
                      <li key={it.id}>
                        {it.entity_type} - {it.result}
                      </li>
                    ),
                  )}
                </ul>
              )}
            </div>
          )}
        </>,
      )}
    </div>
  );
}
