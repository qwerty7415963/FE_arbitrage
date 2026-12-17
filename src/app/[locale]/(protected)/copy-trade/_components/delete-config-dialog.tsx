'use client';

import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { shortAddress } from '@/lib/trader-format';
import type { CopyConfig } from '@/types/copy-trade';

export function DeleteConfigDialog({
  config,
  isPending,
  onCancel,
  onConfirm,
}: {
  config: CopyConfig | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');

  return (
    <Dialog open={Boolean(config)} onOpenChange={(open) => (!open ? onCancel() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('deleteConfigTitle')}</DialogTitle>
          <DialogDescription>
            {config
              ? t('deleteConfigConfirm', {
                  trader: shortAddress(config.wallet_address),
                  venue: config.venue,
                })
              : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
            {tc('cancel')}
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={isPending}>
            {t('removeConfig')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
