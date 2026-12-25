'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { cn } from 'cn';
import { Link } from '@/i18n/navigation';
import { locales } from '@/config/i18n';
import {
  MORE_NAV_ITEMS,
  PRIMARY_NAV_ITEMS,
  isAnyNavItemActive,
  isNavItemActive,
  stripLocalePrefix,
  type NavItem,
} from '@/config/navigation';
import { useCopyTradeFeature } from '@/hooks/use-feature-flags';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const NAV_ITEM_CLASS =
  'relative inline-flex h-full shrink-0 items-center px-2 text-sm font-medium whitespace-nowrap transition-colors motion-reduce:transition-none focus-visible:ring-focus-ring focus-visible:ring-2 focus-visible:ring-inset focus-visible:outline-none xl:px-3';
const ACTIVE_CLASS =
  "text-primary-text after:bg-primary-text after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:content-[''] xl:after:inset-x-3";
const INACTIVE_CLASS = 'text-text-secondary hover:bg-interactive-hover hover:text-foreground';

export interface TopNavProps {
  className?: string;
}

export function TopNav({ className }: TopNavProps) {
  const pathname = usePathname();
  const t = useTranslations('navigation');
  const { copyTradeEnabled } = useCopyTradeFeature();
  const normalized = stripLocalePrefix(pathname, locales);
  const visibleMoreItems = MORE_NAV_ITEMS.filter(
    (item) => item.feature !== 'copyTrade' || copyTradeEnabled,
  );

  return (
    <nav
      aria-label={t('mainNav')}
      className={cn('hidden h-full min-w-0 items-stretch lg:flex', className)}
    >
      <ul className="flex min-w-0 [scrollbar-width:none] items-stretch gap-0.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const active = isNavItemActive(normalized, item.href);
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(NAV_ITEM_CLASS, active ? ACTIVE_CLASS : INACTIVE_CLASS)}
              >
                {t(item.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="flex shrink-0 items-stretch">
        <MoreMenu normalized={normalized} items={visibleMoreItems} />
      </div>
    </nav>
  );
}

interface MoreMenuProps {
  normalized: string;
  items: readonly NavItem[];
}

function MoreMenu({ normalized, items }: MoreMenuProps) {
  const t = useTranslations('navigation');
  const active = isAnyNavItemActive(normalized, items);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        data-active={active ? 'true' : 'false'}
        className={cn(NAV_ITEM_CLASS, 'group gap-1', active ? ACTIVE_CLASS : INACTIVE_CLASS)}
      >
        {t('more')}
        <ChevronDownIcon
          aria-hidden
          className="size-4 transition-transform group-data-[popup-open]:rotate-180 motion-reduce:transition-none"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto min-w-52">
        {items.map((item) => {
          const itemActive = isNavItemActive(normalized, item.href);
          const Icon = item.icon;
          return (
            <DropdownMenuItem
              key={item.href}
              render={<Link href={item.href} aria-current={itemActive ? 'page' : undefined} />}
              className="gap-2 py-1.5"
            >
              <Icon aria-hidden className="size-4" />
              <span>{t(item.labelKey)}</span>
              {itemActive ? (
                <CheckIcon aria-hidden className="text-primary-text ml-auto size-4" />
              ) : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
