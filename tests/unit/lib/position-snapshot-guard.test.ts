import { describe, it, expect } from 'vitest';
import {
  INITIAL_ZERO_STREAK,
  decidePositionSnapshot,
  hasPositionData,
  isEmptyPositionSnapshot,
  type ZeroStreak,
} from '@/lib/position-snapshot-guard';

const current = {
  summary: {
    account_value: 910.33,
    as_of: '2026-11-30T10:00:00Z',
  },
  positions: [{ coin: '2Z' }],
  data_status: 'ready',
  as_of: '2026-11-30T10:00:00Z',
};

function emptySnapshot(asOf: string | null, accountValue: number | null) {
  return {
    summary: accountValue === null ? null : { account_value: accountValue, as_of: asOf },
    positions: [],
    data_status: 'ready',
    as_of: asOf,
  };
}

describe('position snapshot guard', () => {
  it('detects data vs empty snapshots', () => {
    expect(hasPositionData(current)).toBe(true);
    expect(isEmptyPositionSnapshot(emptySnapshot('2026-11-30T10:01:00Z', 0))).toBe(true);
    expect(hasPositionData(emptySnapshot('2026-11-30T10:01:00Z', 12))).toBe(true);
  });

  it('never replaces ready data with a partial empty snapshot (unknown account value)', () => {
    // Regression: WS bootstrap sent an empty snapshot with a null account value
    // twice; the header/positions must keep the last good snapshot.
    const partial = emptySnapshot('2026-11-30T10:05:00Z', null);
    let streak: ZeroStreak = INITIAL_ZERO_STREAK;
    for (let i = 0; i < 5; i += 1) {
      const decision = decidePositionSnapshot(current, partial, streak);
      expect(decision.ignore).toBe(true);
      expect(decision.reason).toBe('partial-empty');
      streak = decision.streak;
    }
    expect(streak).toEqual(INITIAL_ZERO_STREAK);
  });

  it('de-duplicates the same confident empty emitted twice by one bootstrap', () => {
    const empty = emptySnapshot('2026-11-30T10:05:00Z', 0);
    const first = decidePositionSnapshot(current, empty, INITIAL_ZERO_STREAK);
    expect(first.ignore).toBe(true);
    expect(first.reason).toBe('zero-first');

    const second = decidePositionSnapshot(current, empty, first.streak);
    expect(second.ignore).toBe(true);
    expect(second.reason).toBe('duplicate-empty');
  });

  it('accepts a confident empty after two distinct confirmations', () => {
    const first = decidePositionSnapshot(
      current,
      emptySnapshot('2026-11-30T10:05:00Z', 0),
      INITIAL_ZERO_STREAK,
    );
    expect(first.ignore).toBe(true);

    const second = decidePositionSnapshot(
      current,
      emptySnapshot('2026-11-30T10:06:00Z', 0),
      first.streak,
    );
    expect(second.ignore).toBe(false);
    expect(second.reason).toBe('zero-confirmed');
  });

  it('ignores stale empty and error snapshots', () => {
    const stale = decidePositionSnapshot(
      current,
      emptySnapshot('2026-11-30T09:00:00Z', 0),
      INITIAL_ZERO_STREAK,
    );
    expect(stale.reason).toBe('stale-empty');

    const errored = decidePositionSnapshot(
      current,
      { ...emptySnapshot('2026-11-30T10:06:00Z', 0), data_status: 'error' },
      INITIAL_ZERO_STREAK,
    );
    expect(errored.reason).toBe('error');
  });

  it('applies fresh non-empty snapshots and resets the zero streak', () => {
    const streak: ZeroStreak = { count: 1, asOf: '2026-11-30T10:05:00Z' };
    const decision = decidePositionSnapshot(
      current,
      {
        summary: { account_value: 950, as_of: null },
        positions: [{ coin: 'ETH' }],
        data_status: 'ready',
        as_of: '2026-11-30T10:07:00Z',
      },
      streak,
    );
    expect(decision.ignore).toBe(false);
    expect(decision.reason).toBe('apply');
    expect(decision.streak).toEqual(INITIAL_ZERO_STREAK);
  });
});
