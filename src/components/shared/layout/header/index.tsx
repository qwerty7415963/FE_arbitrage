'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ConnectWalletButton } from '@/components/shared/auth/connect-wallet-button';
import { LanguageSwitcher } from '@/components/shared/language-switcher';
import { ThemeToggle } from '@/components/shared/theme/theme-toggle';
import { GlobalSearch } from '@/components/shared/search/global-search';

export function Header() {
  const t = useTranslations('common');

  return (
    <header className="bg-background flex h-14 items-center border-b px-3 lg:h-16 lg:px-6">
      <Link href="/" className="flex shrink-0 items-center gap-2 lg:hidden">
        <div className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-md">
          <span className="text-sm font-bold">A</span>
        </div>
        <span className="text-base font-semibold lg:text-lg">{t('appName')}</span>
      </Link>

      <div className="mx-2 flex min-w-0 flex-1 items-center lg:mx-4">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-1 lg:gap-2">
        <div className="preserve-control-size language-switcher lg:hidden">
          <LanguageSwitcher />
        </div>
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>
        <ConnectWalletButton />
        <div className="preserve-control-size hidden items-center gap-2 lg:flex">
          <div className="language-switcher">
            <LanguageSwitcher />
          </div>
        </div>
      </div>
    </header>
  );
}
