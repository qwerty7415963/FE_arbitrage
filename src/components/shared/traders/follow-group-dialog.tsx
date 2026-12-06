'use client';

import { useEffect, useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/infrastructure/api-client';
import { mapErrorCode } from '@/lib/error-mapping';
import { createTraderGroup, listTraderGroups } from '@/services/traders';
import { GROUP_NAME_MAX_RUNES, type TraderGroup } from '@/types/trader';
import { Loader2Icon, PlusIcon } from 'lucide-react';

const GROUP_DUPLICATE_CODE = 'GROUP-002';
const DEFAULT_GROUP_NAME = 'Main';

interface FollowGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Groups the wallet already belongs to; the first one is preselected. */
  inGroupIds?: string[];
  /** Called with the chosen group id. Rejections keep the dialog open. */
  onConfirm: (groupId: string) => Promise<unknown> | void;
}

export function FollowGroupDialog({
  open,
  onOpenChange,
  inGroupIds = [],
  onConfirm,
}: FollowGroupDialogProps) {
  const t = useTranslations('groups');
  const te = useTranslations();
  const [groups, setGroups] = useState<TraderGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [newName, setNewName] = useState(DEFAULT_GROUP_NAME);
  const [isCreating, setIsCreating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setError(null);
      setLoadError(false);
      setNewName(DEFAULT_GROUP_NAME);
      setSelectedGroupId(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function load() {
      setIsLoadingGroups(true);
      try {
        const data = await listTraderGroups();
        if (cancelled) return;
        setGroups(data);
        const preselected = data.find((g) => inGroupIds.includes(g.id))?.id ?? data[0]?.id ?? null;
        setSelectedGroupId(preselected);
      } catch {
        if (!cancelled) {
          setGroups([]);
          setLoadError(true);
        }
      } finally {
        if (!cancelled) setIsLoadingGroups(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
    // Reload only when the dialog opens; inGroupIds changes while closed are fine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function handleCreateInline() {
    const name = newName.trim();
    if (!name) {
      setError(t('nameRequired'));
      return;
    }
    if ([...name].length > GROUP_NAME_MAX_RUNES) {
      setError(t('nameTooLong'));
      return;
    }
    setIsCreating(true);
    setError(null);
    try {
      const created = await createTraderGroup({ name });
      setGroups((prev) => [created, ...prev]);
      setSelectedGroupId(created.id);
      setNewName(DEFAULT_GROUP_NAME);
      setLoadError(false);
    } catch (err) {
      if (err instanceof ApiError && err.code === GROUP_DUPLICATE_CODE) {
        setError(t('duplicateName'));
      } else {
        setError(err instanceof ApiError ? te(mapErrorCode(err.code)) : te('errors.unknown'));
      }
    } finally {
      setIsCreating(false);
    }
  }

  async function handleConfirm() {
    if (!selectedGroupId) {
      setError(t('selectGroupRequired'));
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirm(selectedGroupId);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiError ? te(mapErrorCode(err.code)) : te('errors.unknown'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('followGroupTitle')}</DialogTitle>
          <DialogDescription>{t('followGroupSubtitle')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label>{t('chooseGroup')}</Label>
          {isLoadingGroups ? (
            <div className="flex flex-col gap-2" role="status" aria-label={t('loading')}>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
          ) : loadError ? (
            <p className="text-destructive text-sm">{te('errors.unknown')}</p>
          ) : groups.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t('empty')}</p>
          ) : (
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {groups.map((g) => (
                <label
                  key={g.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-sm"
                >
                  <input
                    type="radio"
                    name="follow-group"
                    checked={selectedGroupId === g.id}
                    onChange={() => setSelectedGroupId(g.id)}
                    className="h-4 w-4"
                  />
                  <span className="font-medium">{g.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {g.member_count} {t('wallets')}
                  </span>
                </label>
              ))}
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="follow-new-group">{t('createNewGroup')}</Label>
            <div className="flex gap-2">
              <Input
                id="follow-new-group"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t('namePlaceholder')}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleCreateInline}
                disabled={isCreating}
                aria-label={t('createNewGroup')}
              >
                {isCreating ? (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                ) : (
                  <PlusIcon className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">{error}</div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            {t('cancel')}
          </Button>
          <Button onClick={handleConfirm} disabled={isSubmitting || !selectedGroupId}>
            {isSubmitting ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : null}
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
