'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

const POLL_INTERVAL_MS = 30_000;
const RELOAD_DELAY_MS = 5_000;

export function MaintenanceRefresh() {
  const t = useTranslations('maintenance');

  useEffect(() => {
    let disposed = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let reloadTimer: ReturnType<typeof setTimeout> | null = null;
    let reloading = false;

    const poll = async () => {
      if (disposed || reloading) return;
      try {
        const [healthRes, featuresRes] = await Promise.all([
          fetch('/api/health', { cache: 'no-store' }),
          fetch('/api/v1/public/features', { cache: 'no-store' }),
        ]);
        if (!healthRes.ok || !featuresRes.ok) return;
        const body = (await featuresRes.json()) as {
          data?: { maintenance_mode?: unknown } | null;
        } | null;
        if (disposed || reloading) return;
        if (body?.data?.maintenance_mode === false) {
          reloading = true;
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
          reloadTimer = setTimeout(() => {
            if (!disposed) window.location.reload();
          }, RELOAD_DELAY_MS);
        }
      } catch {
        /* keep polling */
      }
    };

    void poll();
    pollTimer = setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);

    return () => {
      disposed = true;
      if (pollTimer) clearInterval(pollTimer);
      if (reloadTimer) clearTimeout(reloadTimer);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      <Button type="button" onClick={() => window.location.reload()}>
        {t('retry')}
      </Button>
      <p className="text-muted-foreground text-sm">{t('autoRefreshHint')}</p>
    </div>
  );
}
