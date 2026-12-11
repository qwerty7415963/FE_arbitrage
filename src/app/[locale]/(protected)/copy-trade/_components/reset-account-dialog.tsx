'use client';

import { useTranslations } from 'next-intl';
import { Loader2Icon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useResetCopyAccount } from '@/hooks/use-copy-trade';
import type { PaperAccountSummary } from '@/types/copy-trade';

export function ResetAccountDialog({
  account,
  onOpenChange,
}: {
  account: PaperAccountSummary | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const toast = useToast();
  const resetAccount = useResetCopyAccount();

  async function handleReset() {
    if (!account) return;
    try {
      await resetAccount.mutateAsync({
        id: account.id,
        input: { idempotency_key: crypto.randomUUID() },
      });
      toast.showSuccess(t('accountReset'));
      onOpenChange(false);
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  return (
    <Dialog open={Boolean(account)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('resetAccountTitle')}</DialogTitle>
          <DialogDescription>
            {account ? t('resetAccountConfirm', { name: account.name }) : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={resetAccount.isPending}
          >
            {tc('cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleReset}
            disabled={resetAccount.isPending}
          >
            {resetAccount.isPending ? <Loader2Icon className="mr-2 size-4 animate-spin" /> : null}
            {t('resetAccountCta')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
