'use client';

import { usePathname } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { locales } from '@/config/i18n';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { MOBILE_NAV_ITEMS, isNavItemActive, stripLocalePrefix } from '@/config/navigation';

export function MobileBottomNav() {
  const pathname = usePathname();
  const t = useTranslations('navigation');
  const normalizedPathname = stripLocalePrefix(pathname, locales);

  return (
    <nav
      aria-label={t('mainNav')}
      className="bg-background/95 border-border-subtle fixed inset-x-0 bottom-0 z-40 min-h-[var(--bottom-nav-height)] border-t backdrop-blur lg:hidden"
      style={{ paddingBottom: 'var(--safe-area-bottom)' }}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 items-stretch gap-0 px-1">
        {MOBILE_NAV_ITEMS.map((item) => {
          const active = isNavItemActive(normalizedPathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[10px] leading-tight font-medium transition-colors motion-reduce:transition-none sm:min-h-14 sm:text-xs',
                  active
                    ? item.mobilePrimary
                      ? 'text-primary-text'
                      : 'text-foreground'
                    : 'text-text-muted hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors motion-reduce:transition-none sm:h-8 sm:w-8',
                    active && 'bg-primary-subtle',
                    active && item.mobilePrimary && 'bg-primary text-primary-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden />
                </span>
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
