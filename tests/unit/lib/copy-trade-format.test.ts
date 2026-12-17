import { describe, expect, it } from 'vitest';
import { formatSizingSummary } from '@/lib/copy-trade';

const t = (key: string) => key;

describe('formatSizingSummary', () => {
  it('formats fixed sizing with the USD suffix', () => {
    expect(formatSizingSummary({ sizing_mode: 'FIXED', sizing_value: 500 }, t)).toBe(
      'sizingFixed · 500.00 valueFixedSuffix',
    );
  });

  it('formats percent-of-equity without repeating the label', () => {
    expect(formatSizingSummary({ sizing_mode: 'PCT_EQUITY', sizing_value: 10 }, t)).toBe(
      '10.00valuePctSuffix',
    );
  });

  it('formats ratio sizing', () => {
    expect(formatSizingSummary({ sizing_mode: 'RATIO', sizing_value: 0.5 }, t)).toBe(
      'sizingRatio · 0.50 valueRatioSuffix',
    );
  });
});
