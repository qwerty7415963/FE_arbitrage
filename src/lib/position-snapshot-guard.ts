export interface PositionSnapshotLike {
  data_status?: string;
  positions?: unknown[] | null;
  summary?: { account_value?: number | null; as_of?: string | null } | null;
  as_of?: string | null;
}

export interface ZeroStreak {
  /** Consecutive confident-empty snapshots seen while current data exists. */
  count: number;
  /** `as_of` of the last confident-empty snapshot (null when unknown). */
  asOf: string | null;
}

export const INITIAL_ZERO_STREAK: ZeroStreak = { count: 0, asOf: null };

export function hasPositionData(snapshot: PositionSnapshotLike | null | undefined): boolean {
  if (!snapshot) return false;
  if (Array.isArray(snapshot.positions) && snapshot.positions.length > 0) return true;
  const accountValue = snapshot.summary?.account_value ?? null;
  return typeof accountValue === 'number' && accountValue > 0;
}

export function isEmptyPositionSnapshot(
  snapshot: PositionSnapshotLike | null | undefined,
): boolean {
  if (!snapshot) return true;
  const hasPositions = Array.isArray(snapshot.positions) && snapshot.positions.length > 0;
  const accountValue = snapshot.summary?.account_value ?? null;
  const hasAccount = typeof accountValue === 'number' && accountValue > 0;
  return !hasPositions && !hasAccount;
}

export function comparePositionAsOf(
  a: string | null | undefined,
  b: string | null | undefined,
): number | null {
  if (!a || !b) return null;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return null;
  if (ta < tb) return -1;
  if (ta === tb) return 0;
  return 1;
}

export type PositionSnapshotDecisionReason =
  | 'error'
  | 'stale-empty'
  | 'partial-empty'
  | 'duplicate-empty'
  | 'zero-first'
  | 'zero-confirmed'
  | 'apply';

export interface PositionSnapshotDecision {
  ignore: boolean;
  streak: ZeroStreak;
  refreshing: boolean;
  reason: PositionSnapshotDecisionReason;
}

/**
 * Decides whether an incoming position snapshot may replace the current one.
 *
 * Guards against spurious zeroing during live bootstrap:
 * - `error` snapshots never replace ready data.
 * - Empty snapshots that are older than the current one are stale.
 * - Empty snapshots whose `account_value` is unknown (null/absent) are treated
 *   as partial upstream reads and never replace data that is already present.
 * - A confident empty (known `account_value`, e.g. 0) requires two consecutive
 *   confirmations, and identical `as_of` values are de-duplicated so one
 *   bootstrap emitting the same snapshot twice cannot zero the UI.
 */
export function decidePositionSnapshot(
  current: PositionSnapshotLike | null | undefined,
  incoming: PositionSnapshotLike,
  streak: ZeroStreak = INITIAL_ZERO_STREAK,
): PositionSnapshotDecision {
  const currentHasData = hasPositionData(current);

  if (incoming.data_status === 'error' && current?.data_status === 'ready' && currentHasData) {
    return { ignore: true, streak, refreshing: false, reason: 'error' };
  }

  if (isEmptyPositionSnapshot(incoming) && currentHasData) {
    const cmp = comparePositionAsOf(incoming.as_of, current?.as_of);
    if (cmp !== null && cmp <= 0) {
      return { ignore: true, streak, refreshing: false, reason: 'stale-empty' };
    }

    // account_value === null/undefined means the upstream read was partial; it
    // is not evidence that the wallet is flat, so it must never wipe real data.
    const accountKnown = typeof incoming.summary?.account_value === 'number';
    if (!accountKnown) {
      return { ignore: true, streak, refreshing: true, reason: 'partial-empty' };
    }

    const asOf = incoming.as_of ?? null;
    if (asOf !== null && asOf === streak.asOf) {
      return { ignore: true, streak, refreshing: false, reason: 'duplicate-empty' };
    }

    const nextStreak: ZeroStreak = { count: streak.count + 1, asOf };
    if (nextStreak.count < 2) {
      return { ignore: true, streak: nextStreak, refreshing: true, reason: 'zero-first' };
    }
    return { ignore: false, streak: nextStreak, refreshing: false, reason: 'zero-confirmed' };
  }

  return { ignore: false, streak: INITIAL_ZERO_STREAK, refreshing: false, reason: 'apply' };
}

export function shouldApplyPositionSnapshot(
  current: PositionSnapshotLike | null | undefined,
  incoming: PositionSnapshotLike,
  streak: ZeroStreak = INITIAL_ZERO_STREAK,
): boolean {
  return !decidePositionSnapshot(current, incoming, streak).ignore;
}

export function shouldIgnorePositionSnapshot(
  current: PositionSnapshotLike | null | undefined,
  incoming: PositionSnapshotLike,
  streak: ZeroStreak = INITIAL_ZERO_STREAK,
): boolean {
  return decidePositionSnapshot(current, incoming, streak).ignore;
}
