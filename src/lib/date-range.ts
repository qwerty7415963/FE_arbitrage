const DAY_MS = 24 * 60 * 60 * 1000;

export interface UtcDayRange {
  from: string;
  to: string;
}

function toDate(value: string | Date): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function startOfUtcDay(value: string | Date): string {
  const date = toDate(value);
  if (!date) return typeof value === 'string' ? value : '';
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  ).toISOString();
}

export function endOfUtcDay(value: string | Date): string {
  const date = toDate(value);
  if (!date) return typeof value === 'string' ? value : '';
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  ).toISOString();
}

export function normalizeUtcDayRange(from: string | Date, to: string | Date): UtcDayRange {
  return { from: startOfUtcDay(from), to: endOfUtcDay(to) };
}

export function defaultUtcDayRange(days = 7, now: Date = new Date()): UtcDayRange {
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const from = new Date(todayStart - days * DAY_MS);
  const to = new Date(todayStart + DAY_MS - 1);
  return { from: from.toISOString(), to: to.toISOString() };
}
