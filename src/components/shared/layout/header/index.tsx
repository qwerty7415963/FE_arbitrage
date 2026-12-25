'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { LanguageSwitcher } from '@/components/shared/language-switcher';
import { ThemeToggle } from '@/components/shared/theme/theme-toggle';
import { GlobalSearch } from '@/components/shared/search/global-search';
import { TopNav } from './top-nav';

export function Header() {
  const t = useTranslations('common');

  return (
    <header className="bg-surface border-border-subtle flex h-14 items-center gap-2 border-b px-3 lg:h-16 lg:px-6">
      <Link href="/" aria-label={t('appName')} className="flex shrink-0 items-center gap-2">
        <div className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-md">
          <span className="text-sm font-bold">A</span>
        </div>
        <span className="text-base font-semibold lg:hidden lg:text-lg xl:inline">
          {t('appName')}
        </span>
      </Link>

      <TopNav />

      <div className="flex min-w-0 flex-1 items-center justify-end">
        <GlobalSearch />
      </div>

      <div className="flex shrink-0 items-center gap-1 lg:gap-2">
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>
        <div className="preserve-control-size language-switcher">
          <LanguageSwitcher />
        </div>
        <ConnectWalletButton />
      </div>
    </header>
  );
}
