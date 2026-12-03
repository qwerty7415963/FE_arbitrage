import type { DataStatus } from '@/types/trader';

export const STATUS_LABEL_KEYS: Record<DataStatus, string> = {
  ready: 'statusReady',
  syncing: 'statusSyncing',
  stale: 'statusStale',
  error: 'statusError',
};

export const STATUS_CLASSES: Record<DataStatus, string> = {
  ready: 'text-wallet-ready',
  syncing: 'text-muted-foreground',
  stale: 'text-freshness',
  error: 'text-destructive',
};

export function isDataStatus(value: string | null | undefined): value is DataStatus {
  return value === 'ready' || value === 'syncing' || value === 'stale' || value === 'error';
}
