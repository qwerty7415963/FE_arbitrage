'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { useUpdateCopyAccount } from '@/hooks/use-copy-trade';
import type { PaperAccountSummary } from '@/types/copy-trade';

export function EditAccountDialog({
  account,
  onOpenChange,
}: {
  account: PaperAccountSummary | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const toast = useToast();
  const updateAccount = useUpdateCopyAccount();

  const open = Boolean(account);
  const [name, setName] = useState('');
  const [leverage, setLeverage] = useState('1');
  const [hedgeMode, setHedgeMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!account) return;
    // Mirror the incoming account into the draft when the dialog opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(account.name);
    setLeverage(String(account.leverage));
    setHedgeMode(account.hedge_mode);
    setError(null);
  }, [account]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!account) return;
    setError(null);

    const trimmedName = name.trim();
    const parsedLeverage = Number(leverage);
    if (!trimmedName) {
      setError(t('validationName'));
      return;
    }
    if (!Number.isFinite(parsedLeverage) || parsedLeverage < 1 || parsedLeverage > 50) {
      setError(t('validationLeverage'));
      return;
    }

    try {
      await updateAccount.mutateAsync({
        id: account.id,
        patch: { name: trimmedName, leverage: parsedLeverage, hedge_mode: hedgeMode },
      });
      toast.showSuccess(t('accountUpdated'));
      onOpenChange(false);
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('editAccountTitle')}</DialogTitle>
          <DialogDescription>{t('editAccountSubtitle')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-account-name">{t('accountName')}</Label>
            <Input
              id="edit-account-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-account-leverage">{t('leverage')}</Label>
            <Input
              id="edit-account-leverage"
              type="number"
              inputMode="decimal"
              min="1"
              max="50"
              step="0.1"
              value={leverage}
              onChange={(e) => setLeverage(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="edit-account-hedge">{t('hedgeMode')}</Label>
              <span className="text-muted-foreground text-xs">{t('hedgeModeHint')}</span>
            </div>
            <Switch
              id="edit-account-hedge"
              checked={hedgeMode}
              onCheckedChange={setHedgeMode}
              aria-label={t('hedgeMode')}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={updateAccount.isPending}
            >
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={updateAccount.isPending}>
              {updateAccount.isPending ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : null}
              {t('saveChanges')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
