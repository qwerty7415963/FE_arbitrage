'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from 'cn';
import { SearchPanel } from './search-panel';

export interface GlobalSearchProps {
  className?: string;
}

export function GlobalSearch({ className }: GlobalSearchProps) {
  const t = useTranslations('search');
  const tc = useTranslations('common');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setDialogOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className={cn('contents', className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="min-[1440px]:hidden"
        aria-label={t('open')}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setDialogOpen(true)}
      >
        <SearchIcon className="h-4 w-4" aria-hidden />
      </Button>

      <button
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setDialogOpen(true)}
        className="border-border text-text-muted hover:bg-interactive-hover hover:text-foreground focus-visible:ring-focus-ring hidden h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none min-[1440px]:inline-flex"
      >
        <SearchIcon aria-hidden className="size-4" />
        <span>{tc('search')}</span>
        <span aria-hidden className="ml-3 flex items-center gap-1">
          <kbd className="bg-surface-secondary border-border flex h-5 min-w-5 items-center justify-center rounded border px-1 font-sans text-[11px] leading-none font-medium">
            {isMac ? '⌘' : 'Ctrl'}
          </kbd>
          <kbd className="bg-surface-secondary border-border flex h-5 min-w-5 items-center justify-center rounded border px-1 font-sans text-[11px] leading-none font-medium">
            K
          </kbd>
        </span>
      </button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="gap-0 p-3 sm:max-w-xl" showCloseButton>
          <DialogTitle className="sr-only">{t('dialogTitle')}</DialogTitle>
          <SearchPanel
            variant="dialog"
            autoFocus
            onClose={() => setDialogOpen(false)}
            onNavigate={() => setDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
