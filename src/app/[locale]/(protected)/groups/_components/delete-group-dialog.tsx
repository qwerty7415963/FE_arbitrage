'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDeleteTraderGroup } from '@/hooks/use-trader-groups';
import { useAuthStore } from '@/lib/stores/auth';
import type { TraderGroup } from '@/types/trader';
import { Loader2Icon } from 'lucide-react';

interface DeleteGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: TraderGroup | null;
  onSuccess: (id: string) => void;
  isLastGroup?: boolean;
}

export function DeleteGroupDialog({
  open,
  onOpenChange,
  group,
  onSuccess,
  isLastGroup = false,
}: DeleteGroupDialogProps) {
  const t = useTranslations('groups');
  const te = useTranslations();
  const deleteGroup = useDeleteTraderGroup();
  const isDeleting = deleteGroup.isPending;

  async function handleDelete() {
    if (!group) return;
    if (!useAuthStore.getState().requireAuth()) return;
    try {
      await deleteGroup.mutateAsync(group.id);
      onSuccess(group.id);
      onOpenChange(false);
    } catch {
      // Delete mutation surfaces the API error as a toast.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('deleteTitle')}</DialogTitle>
          <DialogDescription>{t('deleteConfirm', { name: group?.name ?? '' })}</DialogDescription>
        </DialogHeader>

        {isLastGroup && (
          <div className="bg-warning/10 text-warning rounded-md p-3 text-sm">
            {te('errors.GROUP-004')}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isDeleting}>
            {t('cancel')}
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isDeleting || isLastGroup}>
            {isDeleting ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : null}
            {t('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
