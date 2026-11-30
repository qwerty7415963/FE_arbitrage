export type ScannerRoiUnit = 'percent';
export type GroupRoiUnit = 'fraction';

export function groupFractionToPercent(value: number | null | undefined): number | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  return value * 100;
}

export const groupToPercent = groupFractionToPercent;
export const groupRoiToPercent = groupFractionToPercent;
export const groupWinRateToPercent = groupFractionToPercent;
export const groupMetricToPercent = groupFractionToPercent;
export const fractionToPercent = groupFractionToPercent;
export const toPercentPoints = groupFractionToPercent;
export const toScannerPercent = groupFractionToPercent;
export const convertGroupFractionToPercent = groupFractionToPercent;
