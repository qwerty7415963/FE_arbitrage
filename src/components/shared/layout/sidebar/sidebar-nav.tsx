'use client';

import { usePathname } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { locales } from '@/config/i18n';
import { useTranslations } from 'next-intl';
import { useCopyTradeFeature } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import {
  TrendingUpIcon,
  SettingsIcon,
  FolderIcon,
  RadarIcon,
  LayoutDashboardIcon,
  ArrowLeftRightIcon,
  type LucideIcon,
} from 'lucide-react';

interface NavItem {
  href: string;
  icon: LucideIcon;
  labelKey: string;
}

const navItems: NavItem[] = [
  {
    href: '/funding-arbitrage',
    icon: TrendingUpIcon,
    labelKey: 'fundingArbitrage',
  },
  {
    href: '/groups',
    icon: FolderIcon,
    labelKey: 'groups',
  },
  {
    href: '/copy-trade',
    icon: ArrowLeftRightIcon,
    labelKey: 'copyTrade',
  },
  {
    href: '/traders/overview',
    icon: LayoutDashboardIcon,
    labelKey: 'overview',
  },
  {
    href: '/traders',
    icon: RadarIcon,
    labelKey: 'scanner',
  },
  {
    href: '/settings',
    icon: SettingsIcon,
    labelKey: 'settings',
  },
];

export function SidebarNav() {
  const pathname = usePathname();
  const t = useTranslations('navigation');
  const { copyTradeEnabled } = useCopyTradeFeature();

  const localePrefix = new RegExp(`^/(${locales.join('|')})(?=/|$)`);
  const normalizedPathname = pathname.replace(localePrefix, '') || '/';
  const items = navItems.filter((item) => item.href !== '/copy-trade' || copyTradeEnabled);

  return (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {items.map((item) => {
        const isActive =
          normalizedPathname === item.href ||
          (normalizedPathname.startsWith(item.href + '/') &&
            !(item.href === '/traders' && normalizedPathname.startsWith('/traders/overview')));
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary-subtle text-primary-text border-primary border-l-[3px]'
                : 'text-text-muted hover:bg-interactive-hover hover:text-text-primary',
            )}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span>{t(item.labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
