'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

import { PageHeader } from '@/components/shared/page-header';
import { ErrorState } from '@/components/shared/error-state';
import * as adminService from '@/services/admin';
import { ApiError } from '@/infrastructure/admin-api-client';
import { useAuthStore } from '@/lib/stores/auth';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';

interface FormState {
  max_wallets_per_user: string;
  perp_dexes: string;
  copy_trade_enabled: boolean;
  overview_snapshot_interval_seconds: string;
  maintenance_mode: boolean;
  maintenance_message: string;
}

interface FormErrors {
  max_wallets_per_user?: string;
  perp_dexes?: string;
  overview_snapshot_interval_seconds?: string;
  maintenance_message?: string;
}

function parseDexes(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function validate(form: FormState): {
  errors: FormErrors;
  value?: {
    max_wallets_per_user: number;
    perp_dexes: string[];
    copy_trade_enabled: boolean;
    overview_snapshot_interval_seconds: number;
    maintenance_mode: boolean;
    maintenance_message: string;
  };
} {
  const errors: FormErrors = {};
  const max = Number(form.max_wallets_per_user);
  if (!Number.isInteger(max) || max < 1 || max > 1000) {
    errors.max_wallets_per_user = 'Must be an integer between 1 and 1000';
  }
  const interval = Number(form.overview_snapshot_interval_seconds);
  if (!Number.isInteger(interval) || interval < 300 || interval > 3600) {
    errors.overview_snapshot_interval_seconds = 'Must be an integer between 300 and 3600';
  }
  const dexes = parseDexes(form.perp_dexes);
  if (dexes.length > 1000) errors.perp_dexes = 'Maximum 1000 entries';
  if (dexes.some((d) => d.trim() === '')) errors.perp_dexes = 'Entries must be non-empty';
  const unique = new Set(dexes);
  if (unique.size !== dexes.length) errors.perp_dexes = 'Duplicates are not allowed';
  const maintenanceMessage = form.maintenance_message.trim();
  if (Array.from(maintenanceMessage).length > 500) {
    errors.maintenance_message = 'Must be at most 500 characters';
  }
  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors: {},
    value: {
      max_wallets_per_user: max,
      perp_dexes: dexes,
      copy_trade_enabled: form.copy_trade_enabled,
      overview_snapshot_interval_seconds: interval,
      maintenance_mode: form.maintenance_mode,
      maintenance_message: maintenanceMessage,
    },
  };
}

export default function AdminConfigPage() {
  const t = useTranslations('admin');
  const toast = useToast();
  const queryClient = useQueryClient();
  const isAdmin = useAuthStore((s) => s.user?.role === 'admin');
  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.getSettings(),
  });

  const [form, setForm] = useState<FormState>({
    max_wallets_per_user: '',
    perp_dexes: '',
    copy_trade_enabled: false,
    overview_snapshot_interval_seconds: '',
    maintenance_mode: false,
    maintenance_message: '',
  });
  const [initial, setInitial] = useState<FormState | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    if (settingsQuery.data) {
      const next: FormState = {
        max_wallets_per_user: String(settingsQuery.data.max_wallets_per_user),
        perp_dexes: settingsQuery.data.perp_dexes.join(', '),
        copy_trade_enabled: Boolean(settingsQuery.data.copy_trade_enabled),
        overview_snapshot_interval_seconds: String(
          settingsQuery.data.overview_snapshot_interval_seconds,
        ),
        maintenance_mode: Boolean(settingsQuery.data.maintenance_mode),
        maintenance_message: settingsQuery.data.maintenance_message ?? '',
      };
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm(next);
      setInitial(next);
    }
  }, [settingsQuery.data]);

  const dirty = useMemo(() => {
    if (!initial) return false;
    return (
      form.max_wallets_per_user !== initial.max_wallets_per_user ||
      form.perp_dexes !== initial.perp_dexes ||
      form.copy_trade_enabled !== initial.copy_trade_enabled ||
      form.overview_snapshot_interval_seconds !== initial.overview_snapshot_interval_seconds ||
      form.maintenance_mode !== initial.maintenance_mode ||
      form.maintenance_message !== initial.maintenance_message
    );
  }, [form, initial]);

  const validation = useMemo(() => validate(form), [form]);
  const canSave =
    dirty && Object.keys(validation.errors).length === 0 && !settingsQuery.isLoading && isAdmin;

  const mutation = useMutation({
    mutationFn: (value: NonNullable<ReturnType<typeof validate>['value']>) =>
      adminService.updateSettings(value),
    onSuccess: (data) => {
      const next: FormState = {
        max_wallets_per_user: String(data.max_wallets_per_user),
        perp_dexes: data.perp_dexes.join(', '),
        copy_trade_enabled: Boolean(data.copy_trade_enabled),
        overview_snapshot_interval_seconds: String(data.overview_snapshot_interval_seconds),
        maintenance_mode: Boolean(data.maintenance_mode),
        maintenance_message: data.maintenance_message ?? '',
      };
      setForm(next);
      setInitial(next);
      setErrors({});
      setBanner(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['feature-flags'] });
      toast.showSuccess('Saved');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setBanner(`${err.code}: ${err.message} (request ${err.requestId ?? ''})`);
      } else {
        setBanner(String(err));
      }
    },
  });

  const handleSave = () => {
    const v = validate(form);
    setErrors(v.errors);
    if (v.value) {
      mutation.mutate(v.value);
    }
  };

  if (settingsQuery.isLoading) {
    return <div className="text-muted-foreground text-sm">Loading...</div>;
  }
  if (settingsQuery.error) {
    return (
      <ErrorState message={String(settingsQuery.error)} onRetry={() => settingsQuery.refetch()} />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('configTitle')} description={t('configDescription')} />
      {banner ? (
        <div role="alert" className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
          {banner}
        </div>
      ) : null}
      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('featureFlags')}</h2>
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Label htmlFor="copy-trade-enabled">{t('copyTradeEnabled')}</Label>
            <p className="text-muted-foreground text-sm">{t('copyTradeEnabledHint')}</p>
          </div>
          <Switch
            id="copy-trade-enabled"
            checked={form.copy_trade_enabled}
            onCheckedChange={(next) => setForm((f) => ({ ...f, copy_trade_enabled: next }))}
            aria-label={t('copyTradeEnabled')}
          />
        </div>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('maintenanceTitle')}</h2>
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Label htmlFor="maintenance-mode">{t('maintenanceMode')}</Label>
            <p className="text-muted-foreground text-sm">{t('maintenanceModeHint')}</p>
          </div>
          <Switch
            id="maintenance-mode"
            checked={form.maintenance_mode}
            onCheckedChange={(next) => setForm((f) => ({ ...f, maintenance_mode: next }))}
            aria-label={t('maintenanceMode')}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="maintenance-message">{t('maintenanceMessage')}</Label>
          <textarea
            id="maintenance-message"
            className="border-input bg-background min-h-[80px] w-full rounded-md border px-3 py-2 text-sm"
            maxLength={500}
            value={form.maintenance_message}
            onChange={(e) => setForm((f) => ({ ...f, maintenance_message: e.target.value }))}
          />
          {errors.maintenance_message ? (
            <p className="text-destructive text-sm">{errors.maintenance_message}</p>
          ) : (
            <p className="text-muted-foreground text-sm">{t('maintenanceMessageHint')}</p>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('telegramWalletCap')}</h2>
        <div className="space-y-2">
          <Label htmlFor="max_wallets">{t('maxWalletsPerUser')}</Label>
          <Input
            id="max_wallets"
            type="number"
            value={form.max_wallets_per_user}
            onChange={(e) => setForm((f) => ({ ...f, max_wallets_per_user: e.target.value }))}
          />
          {errors.max_wallets_per_user ? (
            <p className="text-destructive text-sm">{errors.max_wallets_per_user}</p>
          ) : (
            <p className="text-muted-foreground text-sm">1-1000</p>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('perpDexList')}</h2>
        <div className="space-y-2">
          <Label htmlFor="perp_dexes">{t('perpDexes')}</Label>
          <textarea
            id="perp_dexes"
            className="border-input bg-background min-h-[80px] w-full rounded-md border px-3 py-2 text-sm"
            value={form.perp_dexes}
            onChange={(e) => setForm((f) => ({ ...f, perp_dexes: e.target.value }))}
            placeholder="xyz"
          />
          {errors.perp_dexes ? (
            <p className="text-destructive text-sm">{errors.perp_dexes}</p>
          ) : null}
          <p className="text-muted-foreground text-sm">Comma or newline separated</p>
        </div>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t('overviewSnapshotInterval')}</h2>
        <div className="space-y-2">
          <Label htmlFor="interval">{t('snapshotInterval')}</Label>
          <Input
            id="interval"
            type="number"
            value={form.overview_snapshot_interval_seconds}
            onChange={(e) =>
              setForm((f) => ({ ...f, overview_snapshot_interval_seconds: e.target.value }))
            }
          />
          {errors.overview_snapshot_interval_seconds ? (
            <p className="text-destructive text-sm">{errors.overview_snapshot_interval_seconds}</p>
          ) : (
            <p className="text-muted-foreground text-sm">5-60 minutes</p>
          )}
        </div>
      </section>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={!canSave || mutation.isPending}>
          {mutation.isPending ? 'Saving...' : t('save')}
        </Button>
      </div>
    </div>
  );
}
