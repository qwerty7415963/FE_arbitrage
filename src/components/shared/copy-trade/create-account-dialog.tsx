'use client';

import { useState } from 'react';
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
import { useCreateCopyAccount } from '@/hooks/use-copy-trade';
import { useAuthStore } from '@/lib/stores/auth';
import type { PaperAccountSummary } from '@/types/copy-trade';

interface CreateAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (account: PaperAccountSummary) => void;
}

const DEFAULT_BALANCE = '10000';
const DEFAULT_LEVERAGE = '3';

export function CreateAccountDialog({ open, onOpenChange, onCreated }: CreateAccountDialogProps) {
  const t = useTranslations('copyTrade');
  const tc = useTranslations('common');
  const toast = useToast();
  const createAccount = useCreateCopyAccount();

  const [name, setName] = useState('');
  const [balance, setBalance] = useState(DEFAULT_BALANCE);
  const [leverage, setLeverage] = useState(DEFAULT_LEVERAGE);
  const [hedgeMode, setHedgeMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setName('');
    setBalance(DEFAULT_BALANCE);
    setLeverage(DEFAULT_LEVERAGE);
    setHedgeMode(false);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!useAuthStore.getState().requireAuth()) return;

    const trimmedName = name.trim();
    const parsedBalance = Number(balance);
    const parsedLeverage = Number(leverage);

    if (!trimmedName) {
      setError(t('validationName'));
      return;
    }
    if (!Number.isFinite(parsedBalance) || parsedBalance <= 0) {
      setError(t('validationBalance'));
      return;
    }
    if (!Number.isFinite(parsedLeverage) || parsedLeverage < 1 || parsedLeverage > 50) {
      setError(t('validationLeverage'));
      return;
    }

    try {
      const account = await createAccount.mutateAsync({
        name: trimmedName,
        starting_balance: parsedBalance,
        leverage: parsedLeverage,
        hedge_mode: hedgeMode,
      });
      toast.showSuccess(t('accountCreateSuccess'));
      onCreated?.(account);
      onOpenChange(false);
      reset();
    } catch {
      // Mutation hook surfaces the API error as a toast.
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('createAccountTitle')}</DialogTitle>
          <DialogDescription>{t('createAccountSubtitle')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div className="bg-danger-subtle text-danger rounded-md p-3 text-sm" role="alert">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="copy-account-name">{t('accountName')}</Label>
            <Input
              id="copy-account-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('accountNamePlaceholder')}
              autoComplete="off"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="copy-account-balance">{t('startingBalance')}</Label>
              <Input
                id="copy-account-balance"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="copy-account-leverage">{t('leverage')}</Label>
              <Input
                id="copy-account-leverage"
                type="number"
                inputMode="decimal"
                min="1"
                max="50"
                step="0.1"
                value={leverage}
                onChange={(e) => setLeverage(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="copy-account-hedge">{t('hedgeMode')}</Label>
              <span className="text-muted-foreground text-xs">{t('hedgeModeHint')}</span>
            </div>
            <Switch
              id="copy-account-hedge"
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
              disabled={createAccount.isPending}
            >
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={createAccount.isPending}>
              {createAccount.isPending ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : null}
              {t('createAccount')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
