'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useTelegramStatus, useTelegramLink, useTelegramUnlink } from '@/hooks/use-telegram';
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from '@/hooks/use-notification-preferences';
import { useAuthGate } from '@/hooks/use-auth-gate';
import { useAuthStore } from '@/lib/stores/auth';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { ThemeToggle } from '@/components/shared/theme/theme-toggle';
import type { TelegramLinkResponse } from '@/services/telegram';
import { ApiError } from '@/infrastructure/api-client';
import { mapErrorCode } from '@/lib/error-mapping';
import type { NotificationPreferences } from '@/types/trader';
import { cn } from 'cn';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type SettingsTab = 'preferences' | 'alerts';

type PreferenceKey = 'liquidation_warnings' | 'order_algo_fills' | 'deposits_withdrawals';

const PREFERENCE_KEYS: PreferenceKey[] = [
  'liquidation_warnings',
  'order_algo_fills',
  'deposits_withdrawals',
];

export default function SettingsPage() {
  const t = useTranslations('settings');
  const tn = useTranslations('notifications');
  const tc = useTranslations('common');
  const te = useTranslations();
  const locale = useLocale();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setConnectModalOpen = useAuthStore((s) => s.setConnectModalOpen);
  const statusQuery = useTelegramStatus({ enabled: isAuthenticated });
  const gate = useAuthGate({
    isAuthenticated,
    isLoading: statusQuery.isLoading,
    error: statusQuery.error,
  });
  const linkMutation = useTelegramLink();
  const unlinkMutation = useTelegramUnlink();
  const prefsQuery = useNotificationPreferences({ enabled: isAuthenticated });
  const updatePrefs = useUpdateNotificationPreferences();

  const [tab, setTab] = useState<SettingsTab>('preferences');
  const [modalOpen, setModalOpen] = useState(false);
  const [linkData, setLinkData] = useState<TelegramLinkResponse | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const status = statusQuery.data;

  const handleConnect = useCallback(async () => {
    setConnectError(null);
    try {
      const data = await linkMutation.mutateAsync(locale);
      setLinkData(data);
      setModalOpen(true);
    } catch (err) {
      setConnectError(
        err instanceof ApiError
          ? te(mapErrorCode(err.code), { defaultValue: te('errors.unknown') })
          : te('errors.unknown'),
      );
    }
  }, [linkMutation, locale, te]);

  const handleRelink = useCallback(async () => {
    setConnectError(null);
    try {
      await unlinkMutation.mutateAsync();
      const data = await linkMutation.mutateAsync(locale);
      setLinkData(data);
      setModalOpen(true);
    } catch (err) {
      setConnectError(
        err instanceof ApiError
          ? te(mapErrorCode(err.code), { defaultValue: te('errors.unknown') })
          : te('errors.unknown'),
      );
    }
  }, [unlinkMutation, linkMutation, locale, te]);

  useEffect(() => {
    if (!modalOpen) return;
    const started = Date.now();
    const TEN_MINUTES = 10 * 60 * 1000;
    const interval = setInterval(async () => {
      if (Date.now() - started >= TEN_MINUTES) {
        clearInterval(interval);
        return;
      }
      const res = await statusQuery.refetch();
      if (res.data?.connected) {
        setModalOpen(false);
        setLinkData(null);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [modalOpen, statusQuery]);

  async function handleCopy() {
    if (!linkData) return;
    try {
      await navigator.clipboard?.writeText(linkData.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  async function handleDisconnect() {
    setConfirmDisconnect(false);
    try {
      await unlinkMutation.mutateAsync();
    } catch {
      // status query will reflect; ignore
    }
  }

  function handleTogglePreference(key: PreferenceKey, value: boolean) {
    if (!isAuthenticated) return;
    updatePrefs.mutate({ [key]: value } as Partial<NotificationPreferences>);
  }

  const prefs = prefsQuery.data;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <div
        role="tablist"
        aria-label={t('title')}
        className="flex w-full gap-2 rounded-lg border p-1 sm:w-auto sm:self-start"
      >
        {(['preferences', 'alerts'] as const).map((id) => {
          const label = id === 'preferences' ? t('preferencesTab') : t('alertsTab');
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={cn(
                'flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {tab === 'preferences' && (
        <div role="tabpanel" aria-label={t('preferencesTab')}>
          <div className="rounded-lg border p-4">
            <h2 className="text-lg font-semibold">{tc('theme') ?? 'Theme'}</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {tc('toggleTheme') ?? 'Toggle theme'}
            </p>
            <div className="mt-3">
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div role="tabpanel" aria-label={t('alertsTab')} className="flex flex-col gap-4">
          <div className="rounded-lg border p-4">
            <h2 className="text-lg font-semibold">{tn('connections')}</h2>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-md border px-3 py-2">
              <span className="text-sm font-medium">{tn('yourAccount')}</span>
              {status?.connected && (
                <span className="bg-primary-subtle text-primary-text rounded-full px-2 py-0.5 text-xs font-semibold tracking-wide">
                  {tn('telegramOnly')}
                </span>
              )}
            </div>

            <div className="mt-4">
              <h3 className="text-sm font-semibold">{tn('title')}</h3>
              <p className="text-muted-foreground mt-1 text-sm">{tn('description')}</p>

              {gate === 'loading' ? (
                <div className="mt-4 space-y-2">
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-6 w-32" />
                </div>
              ) : gate === 'unauthenticated' ? (
                <div className="mt-4 space-y-3">
                  <div className="text-muted-foreground text-sm">
                    {tn('connectToManageNotifications')}
                  </div>
                  <ConnectWalletButton />
                </div>
              ) : gate === 'expired' ? (
                <div className="mt-4 space-y-3">
                  <div className="text-muted-foreground text-sm">{tn('sessionExpired')}</div>
                  <Button variant="outline" onClick={() => setConnectModalOpen(true)}>
                    {tn('reconnect')}
                  </Button>
                </div>
              ) : gate === 'error' ? (
                <div className="bg-destructive/10 text-destructive mt-4 rounded-md p-3 text-sm">
                  {tn('error')}{' '}
                  <Button variant="link" size="sm" onClick={() => statusQuery.refetch()}>
                    {tn('retry')}
                  </Button>
                </div>
              ) : status?.connected ? (
                <div className="mt-4 space-y-2">
                  <div className="text-sm">
                    {tn('connectedAs', { username: status.tg_username ?? '' })}
                  </div>
                  <div className="text-sm">
                    {tn('locale')}: {status.locale}
                  </div>
                  <div className="text-sm">
                    {tn('groupsEnabled', { count: status.groups_enabled })}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmDisconnect(true)}
                      disabled={unlinkMutation.isPending || linkMutation.isPending}
                    >
                      {tn('disconnect')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleRelink}
                      disabled={unlinkMutation.isPending || linkMutation.isPending}
                    >
                      {tn('relink')}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {connectError && (
                    <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">
                      {connectError}
                    </div>
                  )}
                  <Button onClick={handleConnect} disabled={linkMutation.isPending}>
                    {tn('connect')}
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-lg border p-4">
            <h2 className="text-lg font-semibold">{tn('notificationsSection')}</h2>
            <p className="text-muted-foreground mt-1 text-sm">{tn('notificationsSectionDesc')}</p>

            {!isAuthenticated ? (
              <p className="text-muted-foreground mt-4 text-sm">
                {tn('connectToManageNotifications')}
              </p>
            ) : prefsQuery.isLoading ? (
              <div className="mt-4 flex flex-col gap-3" role="status" aria-label={tn('loading')}>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : prefsQuery.isError ? (
              <div className="bg-destructive/10 text-destructive mt-4 rounded-md p-3 text-sm">
                {tn('preferencesError')}{' '}
                <Button variant="link" size="sm" onClick={() => prefsQuery.refetch()}>
                  {tn('retry')}
                </Button>
              </div>
            ) : (
              <div className="mt-4 flex flex-col divide-y">
                {PREFERENCE_KEYS.map((key) => {
                  const label =
                    key === 'liquidation_warnings'
                      ? tn('liquidationWarnings')
                      : key === 'order_algo_fills'
                        ? tn('orderAlgoFills')
                        : tn('depositsWithdrawals');
                  const description =
                    key === 'liquidation_warnings'
                      ? tn('liquidationWarningsDesc')
                      : key === 'order_algo_fills'
                        ? tn('orderAlgoFillsDesc')
                        : tn('depositsWithdrawalsDesc');
                  const checked = prefs?.[key] ?? true;
                  return (
                    <div key={key} className="flex items-center justify-between gap-4 py-3">
                      <span className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium">{label}</span>
                        <span className="text-muted-foreground text-xs">{description}</span>
                      </span>
                      <Switch
                        aria-label={label}
                        checked={checked}
                        disabled={!isAuthenticated || updatePrefs.isPending}
                        onCheckedChange={(value) => handleTogglePreference(key, value)}
                      />
                    </div>
                  );
                })}
                {updatePrefs.isError && (
                  <p className="text-destructive pt-2 text-sm">{tn('preferenceUpdateError')}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tn('title')}</DialogTitle>
            <DialogDescription>{tn('deepLink')}</DialogDescription>
          </DialogHeader>
          {linkData && (
            <div className="space-y-3">
              <a
                href={linkData.deep_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex"
              >
                <Button>{tn('deepLink')}</Button>
              </a>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{tn('code')}:</span>
                <code className="bg-muted rounded px-2 py-1 text-sm">{linkData.code}</code>
                <Button variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? tn('copied') : tn('copy')}
                </Button>
              </div>
              <div className="text-muted-foreground text-sm">
                {tn('expiresAt')}: {linkData.expires_at}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDisconnect} onOpenChange={setConfirmDisconnect}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tn('disconnect')}</DialogTitle>
            <DialogDescription>{tn('disconnectConfirm')}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDisconnect(false)}>
              {tc('cancel')}
            </Button>
            <Button variant="destructive" onClick={handleDisconnect}>
              {tn('disconnect')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
