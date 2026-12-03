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
  const [dialogOpen, setDialogOpen] = useState(false);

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
      <div className="hidden w-full max-w-md lg:block">
        <SearchPanel variant="inline" />
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="lg:hidden"
        aria-label={t('open')}
        onClick={() => setDialogOpen(true)}
      >
        <SearchIcon className="h-4 w-4" />
      </Button>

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
