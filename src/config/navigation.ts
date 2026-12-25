import {
  ArrowLeftRightIcon,
  BotIcon,
  FolderIcon,
  LayoutDashboardIcon,
  RadarIcon,
  SettingsIcon,
  TrendingUpIcon,
  type LucideIcon,
} from 'lucide-react';

export type NavFeature = 'copyTrade';

export interface NavItem {
  href: string;
  icon: LucideIcon;
  labelKey: string;
  feature?: NavFeature;
  mobilePrimary?: boolean;
}

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { href: '/traders/overview', icon: LayoutDashboardIcon, labelKey: 'overview' },
  { href: '/traders', icon: RadarIcon, labelKey: 'scanner' },
  { href: '/funding-arbitrage', icon: TrendingUpIcon, labelKey: 'fundingArbitrage' },
  { href: '/groups', icon: FolderIcon, labelKey: 'groups' },
];

export const MORE_NAV_ITEMS: readonly NavItem[] = [
  {
    href: '/copy-trade',
    icon: ArrowLeftRightIcon,
    labelKey: 'copyTrade',
    feature: 'copyTrade',
  },
  { href: '/strategy-bot', icon: BotIcon, labelKey: 'strategyBot' },
  { href: '/settings', icon: SettingsIcon, labelKey: 'settings' },
];

export const MOBILE_NAV_ITEMS: readonly NavItem[] = [
  { href: '/traders/overview', icon: LayoutDashboardIcon, labelKey: 'overview' },
  { href: '/groups', icon: FolderIcon, labelKey: 'groups' },
  { href: '/traders', icon: RadarIcon, labelKey: 'scanner', mobilePrimary: true },
  { href: '/funding-arbitrage', icon: TrendingUpIcon, labelKey: 'fundingArbitrage' },
  { href: '/settings', icon: SettingsIcon, labelKey: 'settings' },
];

export function stripLocalePrefix(pathname: string, locales: readonly string[]): string {
  const localePattern = new RegExp(`^/(${locales.join('|')})(?=/|$)`);
  return pathname.replace(localePattern, '') || '/';
}

export function isNavItemActive(normalizedPathname: string, href: string): boolean {
  return (
    normalizedPathname === href ||
    (normalizedPathname.startsWith(href + '/') &&
      !(href === '/traders' && normalizedPathname.startsWith('/traders/overview')))
  );
}

export function isAnyNavItemActive(normalizedPathname: string, items: readonly NavItem[]): boolean {
  return items.some((item) => isNavItemActive(normalizedPathname, item.href));
}
