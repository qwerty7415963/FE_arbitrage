'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCreateTraderGroup, useTraderGroups } from '@/hooks/use-trader-groups';
import { GROUP_NAME_MAX_RUNES } from '@/types/trader';
import { CheckIcon, Loader2Icon, PlusIcon } from 'lucide-react';

interface FollowGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Groups the wallet already belongs to; shown with a "current" hint only. */
  inGroupIds?: string[];
  /** Called with the chosen group id. Rejections keep the dialog open. */
  onConfirm: (groupId: string) => Promise<unknown> | void;
}

/**
 * Compact one-tap group picker backed by the shared group cache. Tapping a
 * group (or creating one) follows the wallet into it immediately — there is
 * deliberately no default target, so a follow never silently lands in "Main".
 */
export function FollowGroupDialog({
  open,
  onOpenChange,
  inGroupIds = [],
  onConfirm,
}: FollowGroupDialogProps) {
  const t = useTranslations('groups');
  const te = useTranslations();
  const groupsQuery = useTraderGroups({ enabled: open });
  const createGroup = useCreateTraderGroup();
  const [newName, setNewName] = useState('');
  const [pending, setPending] = useState<string | 'create' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setError(null);
      setNewName('');
      setPending(null);
    }
  }

  async function handleChoose(groupId: string) {
    if (pending) return;
    setError(null);
    setPending(groupId);
    try {
      await onConfirm(groupId);
      onOpenChange(false);
    } catch {
      // Follow mutations surface their own error toast.
    } finally {
      setPending(null);
    }
  }

  async function handleCreate() {
    if (pending) return;
    const name = newName.trim();
    if (!name) {
      setError(t('nameRequired'));
      return;
    }
    if ([...name].length > GROUP_NAME_MAX_RUNES) {
      setError(t('nameTooLong'));
      return;
    }
    setError(null);
    setPending('create');
    try {
      const created = await createGroup.mutateAsync({ name });
      setNewName('');
      await onConfirm(created.id);
      onOpenChange(false);
    } catch {
      // Create/follow mutations surface their own error toast.
    } finally {
      setPending(null);
    }
  }

  const groups = groupsQuery.data ?? [];
  const busy = pending !== null;
  const currentIds = new Set(inGroupIds);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('followGroupTitle')}</DialogTitle>
          <DialogDescription>{t('followGroupHint')}</DialogDescription>
        </DialogHeader>

        {groupsQuery.isLoading ? (
          <div className="flex flex-col gap-2" role="status" aria-label={t('loading')}>
            <Skeleton className="h-7 w-full" />
            <Skeleton className="h-7 w-2/3" />
          </div>
        ) : groupsQuery.isError ? (
          <p className="text-destructive text-sm">{te('errors.unknown')}</p>
        ) : groups.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('empty')}</p>
        ) : (
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
            {groups.map((g) => {
              const isCurrent = currentIds.has(g.id);
              const isPending = pending === g.id;
              return (
                <Button
                  key={g.id}
                  variant={isCurrent ? 'secondary' : 'outline'}
                  size="sm"
                  className="max-w-full"
                  disabled={busy}
                  onClick={() => handleChoose(g.id)}
                  aria-label={`${g.name} (${g.member_count} ${t('wallets')})`}
                >
                  {isPending ? (
                    <Loader2Icon className="size-3.5 animate-spin" aria-hidden />
                  ) : isCurrent ? (
                    <CheckIcon className="size-3.5" aria-hidden />
                  ) : null}
                  <span className="max-w-[9rem] truncate">{g.name}</span>
                  <span className="text-muted-foreground tabular-nums">{g.member_count}</span>
                </Button>
              );
            })}
          </div>
        )}

        <div className="flex gap-2">
          <Input
            value={newName}
            disabled={busy}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleCreate();
              }
            }}
            placeholder={t('newGroupPlaceholder')}
            aria-label={t('newGroupPlaceholder')}
            maxLength={GROUP_NAME_MAX_RUNES}
          />
          <Button
            variant="outline"
            size="icon"
            onClick={() => void handleCreate()}
            disabled={busy}
            aria-label={t('createNewGroup')}
            title={t('createNewGroup')}
          >
            {pending === 'create' ? (
              <Loader2Icon className="size-4 animate-spin" aria-hidden />
            ) : (
              <PlusIcon className="size-4" aria-hidden />
            )}
          </Button>
        </div>

        {error && (
          <div className="bg-destructive/10 text-destructive rounded-md p-2.5 text-sm">{error}</div>
        )}
      </DialogContent>
    </Dialog>
  );
}
