'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import type {
  Venue,
  Instrument,
  CreateVenueRequest,
  InstrumentType,
  ContractType,
  DiscoveryStatus,
} from '@/types/admin';

export default function AdminMarketDataPage() {
  const t = useTranslations('admin');
  const toast = useToast();
  const qc = useQueryClient();

  // Venues
  const venuesQuery = useQuery({
    queryKey: ['admin', 'venues'],
    queryFn: () => adminService.listVenues(),
  });
  const [venueOpen, setVenueOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null);
  const [venueForm, setVenueForm] = useState({
    code: '',
    name: '',
    venue_type: 'CEX' as 'CEX' | 'PERP_DEX',
    exchange_name: '',
    rest_base_url: '',
    ws_url: '',
    rate_limit_rpm: 60,
    timeout_ms: 5000,
    status: 'ACTIVE' as 'ACTIVE' | 'DISABLED',
  });
  const [deleteVenue, setDeleteVenue] = useState<Venue | null>(null);

  const createVenueMut = useMutation({
    mutationFn: () => adminService.createVenue(venueForm as unknown as CreateVenueRequest),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'venues'] });
      toast.showSuccess(t('saved'));
      setVenueOpen(false);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const updateVenueMut = useMutation({
    mutationFn: () =>
      adminService.updateVenue(editingVenue!.id, {
        name: venueForm.name,
        exchange_name: venueForm.exchange_name,
        rest_base_url: venueForm.rest_base_url,
        ws_url: venueForm.ws_url,
        rate_limit_rpm: venueForm.rate_limit_rpm,
        timeout_ms: venueForm.timeout_ms,
        status: venueForm.status,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'venues'] });
      toast.showSuccess(t('saved'));
      setVenueOpen(false);
      setEditingVenue(null);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const deleteVenueMut = useMutation({
    mutationFn: () => adminService.deleteVenue(deleteVenue!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'venues'] });
      toast.showSuccess(t('deleted'));
      setDeleteVenue(null);
    },
    onError: (e) => toast.showError(String(e)),
  });

  const openCreateVenue = () => {
    setEditingVenue(null);
    setVenueForm({
      code: '',
      name: '',
      venue_type: 'CEX',
      exchange_name: '',
      rest_base_url: '',
      ws_url: '',
      rate_limit_rpm: 60,
      timeout_ms: 5000,
      status: 'ACTIVE',
    });
    setVenueOpen(true);
  };
  const openEditVenue = (v: Venue) => {
    setEditingVenue(v);
    setVenueForm({
      code: v.code,
      name: v.name,
      venue_type: v.venue_type,
      exchange_name: v.exchange_name,
      rest_base_url: v.rest_base_url,
      ws_url: v.ws_url,
      rate_limit_rpm: v.rate_limit_rpm,
      timeout_ms: v.timeout_ms,
      status: v.status,
    });
    setVenueOpen(true);
  };

  // Instruments
  const instrumentsQuery = useQuery({
    queryKey: ['admin', 'instruments'],
    queryFn: async () => {
      // no list endpoint in admin? public GET /v1/instruments exists; use adminApiClient via service? add listInstruments
      return adminService.listInstruments();
    },
  });

  const [instOpen, setInstOpen] = useState(false);
  const [editingInst, setEditingInst] = useState<Instrument | null>(null);
  const [instForm, setInstForm] = useState({
    canonical_symbol: '',
    base_asset: '',
    quote_asset: '',
    instrument_type: 'PERP' as InstrumentType,
    contract_type: 'LINEAR' as ContractType,
    price_tick: '',
    quantity_step: '',
    contract_size: '',
    min_quantity: '',
    min_notional: '',
    margin_asset: '',
    settlement_asset: '',
    discovery_status: 'REVIEWED' as DiscoveryStatus,
  });
  const [deleteInst, setDeleteInst] = useState<Instrument | null>(null);

  const createInstMut = useMutation({
    mutationFn: () =>
      adminService.createInstrument({
        canonical_symbol: instForm.canonical_symbol.trim().toUpperCase(),
        base_asset: instForm.base_asset.trim().toUpperCase(),
        quote_asset: instForm.quote_asset.trim().toUpperCase(),
        instrument_type: instForm.instrument_type,
        contract_type: instForm.contract_type,
        price_tick: instForm.price_tick,
        quantity_step: instForm.quantity_step,
        contract_size: instForm.contract_size || null,
        min_quantity: instForm.min_quantity || null,
        min_notional: instForm.min_notional || null,
        margin_asset: instForm.margin_asset || null,
        settlement_asset: instForm.settlement_asset || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'instruments'] });
      toast.showSuccess(t('saved'));
      setInstOpen(false);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const updateInstMut = useMutation({
    mutationFn: () =>
      adminService.updateInstrument(editingInst!.id, {
        price_tick: instForm.price_tick || undefined,
        quantity_step: instForm.quantity_step || undefined,
        contract_size: instForm.contract_size || null,
        min_quantity: instForm.min_quantity || null,
        min_notional: instForm.min_notional || null,
        margin_asset: instForm.margin_asset || null,
        settlement_asset: instForm.settlement_asset || null,
        discovery_status: instForm.discovery_status,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'instruments'] });
      toast.showSuccess(t('saved'));
      setInstOpen(false);
      setEditingInst(null);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const deleteInstMut = useMutation({
    mutationFn: () => adminService.deleteInstrument(deleteInst!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'instruments'] });
      toast.showSuccess(t('deleted'));
      setDeleteInst(null);
    },
    onError: (e) => toast.showError(String(e)),
  });
  const toggleTradingMut = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      adminService.enableInstrumentTrading(id, enabled),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'instruments'] });
      toast.showSuccess(t('saved'));
    },
    onError: (e) => toast.showError(String(e)),
  });

  const openCreateInst = () => {
    setEditingInst(null);
    setInstForm({
      canonical_symbol: '',
      base_asset: '',
      quote_asset: '',
      instrument_type: 'PERP',
      contract_type: 'LINEAR',
      price_tick: '',
      quantity_step: '',
      contract_size: '',
      min_quantity: '',
      min_notional: '',
      margin_asset: '',
      settlement_asset: '',
      discovery_status: 'REVIEWED',
    });
    setInstOpen(true);
  };
  const openEditInst = (ins: Instrument) => {
    setEditingInst(ins);
    setInstForm({
      canonical_symbol: ins.canonical_symbol,
      base_asset: ins.base_asset,
      quote_asset: ins.quote_asset,
      instrument_type: ins.instrument_type,
      contract_type: ins.contract_type,
      price_tick: ins.price_tick,
      quantity_step: ins.quantity_step,
      contract_size: ins.contract_size ?? '',
      min_quantity: ins.min_quantity ?? '',
      min_notional: ins.min_notional ?? '',
      margin_asset: ins.margin_asset ?? '',
      settlement_asset: ins.settlement_asset ?? '',
      discovery_status: ins.discovery_status,
    });
    setInstOpen(true);
  };

  // Venue instruments
  const [viForm, setViForm] = useState({ venue_id: '', instrument_id: '', venue_symbol: '' });
  const createViMut = useMutation({
    mutationFn: () => adminService.createVenueInstrument(viForm),
    onSuccess: () => {
      toast.showSuccess(t('saved'));
      setViForm({ venue_id: '', instrument_id: '', venue_symbol: '' });
    },
    onError: (e) => toast.showError(String(e)),
  });

  // Market subscribe
  const [subForm, setSubForm] = useState({ venue_id: '', instrument_id: '', channel: 'trades' });
  const [subResult, setSubResult] = useState<string | null>(null);
  const subscribeMut = useMutation({
    mutationFn: () =>
      adminService.subscribeMarket(subForm.venue_id, subForm.instrument_id, subForm.channel),
    onSuccess: (data) => {
      setSubResult(JSON.stringify(data));
      toast.showSuccess(t('subscribed'));
    },
    onError: (e) => toast.showError(String(e)),
  });

  // Orderbook resync
  const [resyncForm, setResyncForm] = useState({ venue_id: '', instrument_id: '', depth: 10 });
  const [resyncResult, setResyncResult] = useState<string | null>(null);
  const resyncMut = useMutation({
    mutationFn: () =>
      adminService.resyncOrderbook({
        venue_id: resyncForm.venue_id,
        instrument_id: resyncForm.instrument_id,
        depth: resyncForm.depth,
      }),
    onSuccess: (data) => {
      setResyncResult(data.status);
      toast.showSuccess(t('resyncRequested'));
    },
    onError: (e) => toast.showError(String(e)),
  });

  if (venuesQuery.isLoading || instrumentsQuery.isLoading) {
    return <div className="text-muted-foreground text-sm">Loading...</div>;
  }
  if (venuesQuery.error)
    return <ErrorState message={String(venuesQuery.error)} onRetry={() => venuesQuery.refetch()} />;
  if (instrumentsQuery.error)
    return (
      <ErrorState
        message={String(instrumentsQuery.error)}
        onRetry={() => instrumentsQuery.refetch()}
      />
    );

  const venues = venuesQuery.data ?? [];
  const instruments = instrumentsQuery.data ?? [];

  return (
    <div className="space-y-8">
      <PageHeader title={t('marketDataTitle')} description={t('marketDataDescription')} />

      {/* Venues */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('venues')}</h2>
          <Button size="sm" onClick={openCreateVenue}>
            {t('addVenue')}
          </Button>
        </div>
        {venues.length === 0 ? (
          <EmptyState title={t('noData')} />
        ) : (
          <DataTable<Venue>
            data={venues}
            getRowKey={(r) => r.id}
            columns={[
              { key: 'code', header: t('code') },
              { key: 'name', header: t('name') },
              { key: 'venue_type', header: t('type') },
              { key: 'status', header: t('status') },
              {
                key: 'actions',
                header: t('actions'),
                render: (r) => (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEditVenue(r)}>
                      {t('edit')}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setDeleteVenue(r)}>
                      {t('delete')}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </section>

      <Dialog open={venueOpen} onOpenChange={setVenueOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingVenue ? t('editVenue') : t('addVenue')}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1">
              <Label>{t('code')}</Label>
              <Input
                value={venueForm.code}
                disabled={!!editingVenue}
                onChange={(e) => setVenueForm((f) => ({ ...f, code: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('name')}</Label>
              <Input
                value={venueForm.name}
                onChange={(e) => setVenueForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('type')}</Label>
              <select
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                value={venueForm.venue_type}
                onChange={(e) =>
                  setVenueForm((f) => ({ ...f, venue_type: e.target.value as 'CEX' | 'PERP_DEX' }))
                }
              >
                <option value="CEX">CEX</option>
                <option value="PERP_DEX">PERP_DEX</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>{t('exchangeName')}</Label>
              <Input
                value={venueForm.exchange_name}
                onChange={(e) => setVenueForm((f) => ({ ...f, exchange_name: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('restBaseUrl')}</Label>
              <Input
                value={venueForm.rest_base_url}
                onChange={(e) => setVenueForm((f) => ({ ...f, rest_base_url: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('wsUrl')}</Label>
              <Input
                value={venueForm.ws_url}
                onChange={(e) => setVenueForm((f) => ({ ...f, ws_url: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>{t('rateLimitRpm')}</Label>
                <Input
                  type="number"
                  value={venueForm.rate_limit_rpm}
                  onChange={(e) =>
                    setVenueForm((f) => ({ ...f, rate_limit_rpm: Number(e.target.value) }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>{t('timeoutMs')}</Label>
                <Input
                  type="number"
                  value={venueForm.timeout_ms}
                  onChange={(e) =>
                    setVenueForm((f) => ({ ...f, timeout_ms: Number(e.target.value) }))
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t('status')}</Label>
              <select
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                value={venueForm.status}
                onChange={(e) =>
                  setVenueForm((f) => ({ ...f, status: e.target.value as 'ACTIVE' | 'DISABLED' }))
                }
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="DISABLED">DISABLED</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => (editingVenue ? updateVenueMut.mutate() : createVenueMut.mutate())}
              disabled={createVenueMut.isPending || updateVenueMut.isPending}
            >
              {createVenueMut.isPending || updateVenueMut.isPending ? t('saving') : t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteVenue}
        onOpenChange={(v) => !v && setDeleteVenue(null)}
        title={t('deleteVenue')}
        description={deleteVenue?.name}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => deleteVenueMut.mutate()}
      />

      {/* Instruments */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('instruments')}</h2>
          <Button size="sm" onClick={openCreateInst}>
            {t('addInstrument')}
          </Button>
        </div>
        {instruments.length === 0 ? (
          <EmptyState title={t('noData')} />
        ) : (
          <DataTable<Instrument>
            data={instruments}
            getRowKey={(r) => r.id}
            columns={[
              { key: 'canonical_symbol', header: t('symbol') },
              { key: 'base_asset', header: t('baseAsset') },
              { key: 'quote_asset', header: t('quoteAsset') },
              { key: 'instrument_type', header: t('type') },
              {
                key: 'trading_enabled',
                header: t('trading'),
                render: (r) => (r.trading_enabled ? 'On' : 'Off'),
              },
              {
                key: 'actions',
                header: t('actions'),
                render: (r) => (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEditInst(r)}>
                      {t('edit')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toggleTradingMut.mutate({ id: r.id, enabled: !r.trading_enabled })
                      }
                    >
                      {r.trading_enabled ? t('disableTrading') : t('enableTrading')}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setDeleteInst(r)}>
                      {t('delete')}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </section>

      <Dialog open={instOpen} onOpenChange={setInstOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingInst ? t('editInstrument') : t('addInstrument')}</DialogTitle>
          </DialogHeader>
          <div className="grid max-h-[70vh] gap-3 overflow-y-auto">
            <div className="space-y-1">
              <Label>{t('canonicalSymbol')}</Label>
              <Input
                value={instForm.canonical_symbol}
                disabled={!!editingInst}
                onChange={(e) => setInstForm((f) => ({ ...f, canonical_symbol: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>{t('baseAsset')}</Label>
                <Input
                  value={instForm.base_asset}
                  disabled={!!editingInst}
                  onChange={(e) => setInstForm((f) => ({ ...f, base_asset: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('quoteAsset')}</Label>
                <Input
                  value={instForm.quote_asset}
                  disabled={!!editingInst}
                  onChange={(e) => setInstForm((f) => ({ ...f, quote_asset: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>{t('instrumentType')}</Label>
                <select
                  className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                  value={instForm.instrument_type}
                  disabled={!!editingInst}
                  onChange={(e) =>
                    setInstForm((f) => ({
                      ...f,
                      instrument_type: e.target.value as InstrumentType,
                    }))
                  }
                >
                  <option value="SPOT">SPOT</option>
                  <option value="PERP">PERP</option>
                  <option value="FUTURE">FUTURE</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>{t('contractType')}</Label>
                <select
                  className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                  value={instForm.contract_type}
                  disabled={!!editingInst}
                  onChange={(e) =>
                    setInstForm((f) => ({ ...f, contract_type: e.target.value as ContractType }))
                  }
                >
                  <option value="LINEAR">LINEAR</option>
                  <option value="INVERSE">INVERSE</option>
                  <option value="SPOT">SPOT</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>{t('priceTick')}</Label>
                <Input
                  value={instForm.price_tick}
                  onChange={(e) => setInstForm((f) => ({ ...f, price_tick: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('quantityStep')}</Label>
                <Input
                  value={instForm.quantity_step}
                  onChange={(e) => setInstForm((f) => ({ ...f, quantity_step: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>{t('contractSize')}</Label>
                <Input
                  value={instForm.contract_size}
                  onChange={(e) => setInstForm((f) => ({ ...f, contract_size: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('minQuantity')}</Label>
                <Input
                  value={instForm.min_quantity}
                  onChange={(e) => setInstForm((f) => ({ ...f, min_quantity: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>{t('minNotional')}</Label>
                <Input
                  value={instForm.min_notional}
                  onChange={(e) => setInstForm((f) => ({ ...f, min_notional: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('marginAsset')}</Label>
                <Input
                  value={instForm.margin_asset}
                  onChange={(e) => setInstForm((f) => ({ ...f, margin_asset: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t('settlementAsset')}</Label>
              <Input
                value={instForm.settlement_asset}
                onChange={(e) => setInstForm((f) => ({ ...f, settlement_asset: e.target.value }))}
              />
            </div>
            {editingInst && (
              <div className="space-y-1">
                <Label>{t('discoveryStatus')}</Label>
                <select
                  className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                  value={instForm.discovery_status}
                  onChange={(e) =>
                    setInstForm((f) => ({
                      ...f,
                      discovery_status: e.target.value as DiscoveryStatus,
                    }))
                  }
                >
                  <option value="DISCOVERED">DISCOVERED</option>
                  <option value="REVIEWED">REVIEWED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              onClick={() => (editingInst ? updateInstMut.mutate() : createInstMut.mutate())}
              disabled={createInstMut.isPending || updateInstMut.isPending}
            >
              {createInstMut.isPending || updateInstMut.isPending ? t('saving') : t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteInst}
        onOpenChange={(v) => !v && setDeleteInst(null)}
        title={t('deleteInstrument')}
        description={deleteInst?.canonical_symbol}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => deleteInstMut.mutate()}
      />

      {/* Venue instruments create */}
      <section className="space-y-3 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('createVenueInstrument')}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <Label>{t('venueId')}</Label>
            <Input
              value={viForm.venue_id}
              onChange={(e) => setViForm((f) => ({ ...f, venue_id: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('instrumentId')}</Label>
            <Input
              value={viForm.instrument_id}
              onChange={(e) => setViForm((f) => ({ ...f, instrument_id: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('venueSymbol')}</Label>
            <Input
              value={viForm.venue_symbol}
              onChange={(e) => setViForm((f) => ({ ...f, venue_symbol: e.target.value }))}
            />
          </div>
        </div>
        <Button
          onClick={() => createViMut.mutate()}
          disabled={
            createViMut.isPending ||
            !viForm.venue_id ||
            !viForm.instrument_id ||
            !viForm.venue_symbol
          }
        >
          {createViMut.isPending ? t('saving') : t('create')}
        </Button>
      </section>

      {/* Market subscribe */}
      <section className="space-y-3 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('marketSubscribe')}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <Label>{t('venueId')}</Label>
            <Input
              value={subForm.venue_id}
              onChange={(e) => setSubForm((f) => ({ ...f, venue_id: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('instrumentId')}</Label>
            <Input
              value={subForm.instrument_id}
              onChange={(e) => setSubForm((f) => ({ ...f, instrument_id: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('channel')}</Label>
            <Input
              value={subForm.channel}
              onChange={(e) => setSubForm((f) => ({ ...f, channel: e.target.value }))}
            />
          </div>
        </div>
        <Button
          onClick={() => subscribeMut.mutate()}
          disabled={subscribeMut.isPending || !subForm.venue_id || !subForm.instrument_id}
        >
          {subscribeMut.isPending ? t('subscribing') : t('subscribe')}
        </Button>
        {subResult ? <pre className="bg-muted rounded p-2 text-xs">{subResult}</pre> : null}
      </section>

      {/* Orderbook resync */}
      <section className="space-y-3 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('orderbookResync')}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <Label>{t('venueId')}</Label>
            <Input
              value={resyncForm.venue_id}
              onChange={(e) => setResyncForm((f) => ({ ...f, venue_id: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('instrumentId')}</Label>
            <Input
              value={resyncForm.instrument_id}
              onChange={(e) => setResyncForm((f) => ({ ...f, instrument_id: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('depth')}</Label>
            <Input
              type="number"
              value={resyncForm.depth}
              onChange={(e) => setResyncForm((f) => ({ ...f, depth: Number(e.target.value) }))}
            />
          </div>
        </div>
        <Button
          onClick={() => resyncMut.mutate()}
          disabled={resyncMut.isPending || !resyncForm.venue_id || !resyncForm.instrument_id}
        >
          {resyncMut.isPending ? t('resyncing') : t('resync')}
        </Button>
        {resyncResult ? <p className="text-muted-foreground text-sm">{resyncResult}</p> : null}
      </section>
    </div>
  );
}
