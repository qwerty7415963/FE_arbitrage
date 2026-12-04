import { describe, it, expect } from 'vitest';
import {
  defaultUtcDayRange,
  endOfUtcDay,
  normalizeUtcDayRange,
  startOfUtcDay,
} from '@/lib/date-range';

describe('date-range', () => {
  it('normalizes a timestamp to the UTC start of its day', () => {
    expect(startOfUtcDay('2026-01-08T15:30:45.123Z')).toBe('2026-01-08T00:00:00.000Z');
  });

  it('normalizes a timestamp to the UTC end of its day', () => {
    expect(endOfUtcDay('2026-01-08T15:30:45.123Z')).toBe('2026-01-08T23:59:59.999Z');
  });

  it('normalizes both range ends and ignores time-of-day', () => {
    expect(normalizeUtcDayRange('2026-01-01T15:30:00.000Z', '2026-01-08T01:02:03.456Z')).toEqual({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-01-08T23:59:59.999Z',
    });
  });

  it('produces a stable range for the same selected days', () => {
    const first = normalizeUtcDayRange('2026-01-01T09:00:00.000Z', '2026-01-08T09:00:00.000Z');
    const second = normalizeUtcDayRange('2026-01-01T21:45:12.987Z', '2026-01-08T22:10:44.111Z');
    expect(second).toEqual(first);
  });

  it('builds a default range of UTC day boundaries', () => {
    const now = new Date('2026-01-08T15:30:00.000Z');
    expect(defaultUtcDayRange(7, now)).toEqual({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-01-08T23:59:59.999Z',
    });
  });

  it('leaves unparseable input untouched', () => {
    expect(startOfUtcDay('not-a-date')).toBe('not-a-date');
    expect(endOfUtcDay('not-a-date')).toBe('not-a-date');
  });
});
