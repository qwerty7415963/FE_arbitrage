'use client';

import { usePathname, useRouter } from 'next/navigation';

import { useEffect } from 'react';
import { useAuthStore } from '@/lib/stores/auth';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { locales } from '@/config/i18n';
import {
  LayoutDashboard,
  Settings,
  Database,
  BarChart3,
  Image,
  Cog,
  ScrollText,
  LogOut,
} from 'lucide-react';

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/config', label: 'Config', icon: Settings },
  { href: '/admin/traders', label: 'Traders', icon: BarChart3 },
  { href: '/admin/market-data', label: 'Market Data', icon: Database },
  { href: '/admin/assets', label: 'Assets', icon: Image },
  { href: '/admin/engines', label: 'Engines', icon: Cog },
  { href: '/admin/audit', label: 'Audit', icon: ScrollText },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const { isInitialized, isLoading, isAuthenticated, user, logout } = useAuthStore();
  const isLogin = pathname?.endsWith('/admin/login');

  const localePrefix = new RegExp(`^/(${locales.join('|')})(?=/|$)`);
  const normalized = (pathname || '').replace(localePrefix, '') || '/';

  useEffect(() => {
    if (isLogin) return;
    if (isInitialized && !isLoading && !isAuthenticated) {
      router.replace(pathname?.replace(/\/admin.*/, '/admin/login') || '/admin/login');
    }
  }, [isLogin, isInitialized, isLoading, isAuthenticated, router, pathname]);

  if (isLogin) {
    return <div className="min-h-screen">{children}</div>;
  }

  if (!isInitialized || isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-4 border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (user?.role !== 'admin') {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold">403</h1>
          <p className="text-muted-foreground">You do not have admin access.</p>
          <Button
            onClick={() => {
              void logout();
            }}
          >
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-60 shrink-0 border-r lg:flex lg:flex-col">
        <div className="border-b px-4 py-4 text-lg font-semibold">Admin</div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV.map((item) => {
            const isActive = normalized === item.href || normalized.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-primary-subtle text-primary-text'
                    : 'text-text-muted hover:bg-interactive-hover'
                }`}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void logout()}
            className="w-full justify-start gap-2"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </aside>
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center border-b px-4 lg:px-6">
          <span className="text-sm font-medium">Admin Console</span>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
