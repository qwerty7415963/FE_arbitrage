'use client';

import { Header } from './header';
import { MobileBottomNav } from './mobile-bottom-nav';
import { Button } from '@/components/ui/button';
import { ConnectWalletModal } from '@/components/shared/auth/connect-wallet-modal';
import { useSessionExpired } from '@/components/shared/providers';
import { useTranslations } from 'next-intl';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { sessionExpired, dismissSessionExpired } = useSessionExpired();
  const t = useTranslations('common');

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Header />
      {sessionExpired && (
        <div
          role="status"
          className="border-warning/40 bg-warning-subtle text-warning flex items-center justify-between gap-3 border-b px-4 py-2 text-sm lg:px-6"
        >
          <span>{t('sessionExpired')}</span>
          <Button variant="ghost" size="sm" onClick={dismissSessionExpired}>
            {t('dismiss')}
          </Button>
        </div>
      )}
      <main className="flex-1 overflow-y-auto p-4 pb-[calc(var(--bottom-nav-height)+var(--safe-area-bottom)+1rem)] lg:p-6 lg:pb-6">
        {children}
      </main>
      <MobileBottomNav />
      <ConnectWalletModal />
    </div>
  );
}
