'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useThemeStore } from '@/lib/stores/theme';

const OPTIONS = [
  { mode: 'light' as const, icon: Sun, key: 'light' },
  { mode: 'dark' as const, icon: Moon, key: 'dark' },
  { mode: 'system' as const, icon: Monitor, key: 'system' },
];

export function ThemeToggle() {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const t = useTranslations('theme');
  const ActiveIcon = OPTIONS.find((option) => option.mode === mode)?.icon ?? Monitor;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" aria-label={t('toggle')} />}>
        <ActiveIcon className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {OPTIONS.map(({ mode: optionMode, icon: Icon, key }) => (
          <DropdownMenuItem
            key={optionMode}
            aria-current={mode === optionMode}
            onClick={() => setMode(optionMode)}
          >
            <Icon className="h-4 w-4" />
            {t(key)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
