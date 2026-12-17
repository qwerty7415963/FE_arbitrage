'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Skeleton } from '@/components/ui/skeleton';
import { formatSignedPercent, formatSignedUsd, formatUsd } from '@/lib/trader-format';
import { getGroupPerformance } from '@/services/traders';
import type { GroupPerformanceResponse } from '@/types/trader';

type Range = '1D' | '7D' | '30D';
type Metric = 'pnl' | 'roi' | 'value';

const W = 600;
const H = 200;
const Y_TICKS = 5;
const X_TICKS = 5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const RANGE_LABEL: Record<Range, string> = {
  '1D': 'range1D',
  '7D': 'range7D',
  '30D': 'range30D',
};

const METRIC_LABEL: Record<Metric, string> = {
  pnl: 'chartCumulativePnl',
  roi: 'chartRoi',
  value: 'chartAccountValue',
};

export interface GroupPerformanceChartProps {
  groupId: string;
  period?: Range;
  embedded?: boolean;
  refreshKey?: number;
}

function parseTime(iso: string): number {
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? NaN : parsed;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatAxisTime(iso: string, range: Range, granularity?: 'intraday' | 'daily'): string {
  const time = parseTime(iso);
  if (!Number.isFinite(time)) return '';
  const date = new Date(time);
  if (range === '1D' || granularity === 'intraday') {
    return `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
  }
  return `${MONTHS[date.getUTCMonth()]} ${pad2(date.getUTCDate())}`;
}

function formatAxisValue(value: number, metric: Metric): string {
  if (metric === 'roi') {
    if (Math.abs(value) < 0.05) return '0%';
    return `${value > 0 ? '+' : '-'}${Math.abs(value).toFixed(1)}%`;
  }
  return formatUsd(value) ?? '';
}

function formatPointValue(value: number, metric: Metric): string {
  if (metric === 'roi') return formatSignedPercent(value) ?? '—';
  if (metric === 'value') return formatUsd(value) ?? '—';
  return formatSignedUsd(value);
}

function tickIndexes(length: number, count: number): number[] {
  if (length === 0) return [];
  if (length <= count) return Array.from({ length }, (_, index) => index);
  return Array.from({ length: count }, (_, index) =>
    Math.round((index * (length - 1)) / (count - 1)),
  );
}

interface ChartPoint {
  t: number;
  iso: string;
  v: number | null;
}

/**
 * Range-scoped group performance chart with labeled axes:
 * - Y: 5 ticks in $ or % (+ gridlines, emphasized zero line for PnL/ROI).
 * - X: time ticks (HH:mm for 1D, "Mon DD" for 7D/30D).
 * - ROI is derived from the BE 100-based roi_index as % return since the first point.
 */
export function GroupPerformanceChart({
  groupId,
  period,
  embedded = false,
  refreshKey,
}: GroupPerformanceChartProps) {
  const t = useTranslations('groups');
  const range: Range = period ?? '30D';
  const [metric, setMetric] = useState<Metric>('pnl');
  const [hovered, setHovered] = useState<number | null>(null);
  const [data, setData] = useState<GroupPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [prevRange, setPrevRange] = useState(range);
  if (range !== prevRange) {
    setPrevRange(range);
    setHovered(null);
  }

  useEffect(() => {
    let cancelled = false;
    getGroupPerformance(groupId, range)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setMetric((current) => {
          const availability = res.metric_availability;
          if (current === 'pnl' && availability?.cumulative_realized_pnl) return 'pnl';
          if (current === 'roi' && availability?.roi) return 'roi';
          if (current === 'value' && availability?.account_value) return 'value';
          if (availability?.cumulative_realized_pnl) return 'pnl';
          if (availability?.roi) return 'roi';
          return 'value';
        });
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, range, refreshKey]);

  const roiBase = useMemo(() => {
    const first = (data?.points ?? []).find(
      (p) => typeof p.roi_index === 'number' && Number.isFinite(p.roi_index),
    );
    return first?.roi_index ?? null;
  }, [data]);

  const points = useMemo(() => {
    const rows: ChartPoint[] = (data?.points ?? []).map((point) => {
      let value: number | null;
      if (metric === 'pnl') value = point.cumulative_realized_pnl;
      else if (metric === 'value') value = point.account_value;
      else if (point.roi_index != null && roiBase) {
        value = (point.roi_index / roiBase - 1) * 100;
      } else value = null;
      return { t: parseTime(point.t), iso: point.t, v: value };
    });
    rows.sort((a, b) => a.t - b.t);
    return rows;
  }, [data, metric, roiBase]);

  const finitePoints = useMemo(
    () => points.filter((p) => Number.isFinite(p.t) && p.v !== null && Number.isFinite(p.v)),
    [points],
  );

  const availability = data?.metric_availability;
  const showLoading = loading || (data !== null && data.period !== range);
  const hasPoints = finitePoints.length > 0;
  const firstPoint = hasPoints ? finitePoints[0] : null;
  const lastPoint = hasPoints ? finitePoints[finitePoints.length - 1] : null;
  const requestedFromTime = data?.from ? Date.parse(data.from) : NaN;
  const showStartsAt =
    firstPoint != null && Number.isFinite(requestedFromTime) && firstPoint.t > requestedFromTime;

  const values = finitePoints.map((p) => p.v as number);
  let min = hasPoints ? Math.min(...values) : 0;
  let max = hasPoints ? Math.max(...values) : 1;
  if (metric !== 'value') {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  if (max === min) max = min + 1;
  const pad = (max - min) * 0.08;
  min -= pad;
  max += pad;

  const tMin = hasPoints ? finitePoints[0].t : 0;
  const tMax = hasPoints ? finitePoints[finitePoints.length - 1].t : 1;
  const xOf = (time: number) => (tMax === tMin ? W / 2 : ((time - tMin) / (tMax - tMin)) * W);
  const yOf = (value: number) => H - ((value - min) / (max - min)) * H;
  const zeroInDomain = metric !== 'value' && min <= 0 && max >= 0;
  const zeroY = zeroInDomain ? yOf(0) : H;
  const areaBaseline = metric === 'value' ? H : zeroY;

  const segments: Array<Array<{ x: number; y: number }>> = [];
  let currentSegment: Array<{ x: number; y: number }> = [];
  for (const point of points) {
    if (point.v === null || !Number.isFinite(point.v) || !Number.isFinite(point.t)) {
      if (currentSegment.length > 0) {
        segments.push(currentSegment);
        currentSegment = [];
      }
      continue;
    }
    currentSegment.push({ x: xOf(point.t), y: yOf(point.v) });
  }
  if (currentSegment.length > 0) segments.push(currentSegment);

  const linePath = segments
    .map((segment) =>
      segment.map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x} ${coord.y}`).join(' '),
    )
    .join(' ');
  const areaPath = segments
    .map((segment) => {
      const first = segment[0];
      const last = segment[segment.length - 1];
      const line = segment
        .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x} ${coord.y}`)
        .join(' ');
      return `${line} L ${last.x} ${areaBaseline} L ${first.x} ${areaBaseline} Z`;
    })
    .join(' ');

  const yTicks = Array.from(
    { length: Y_TICKS },
    (_, index) => max - ((max - min) * index) / (Y_TICKS - 1),
  );
  const xTickIndexes = tickIndexes(points.length, X_TICKS);
  const xTickPoints = xTickIndexes.map((index) => points[index]).filter(Boolean);
  const lastValue = lastPoint?.v ?? null;
  const firstValue = firstPoint?.v ?? null;

  const positiveTone = (value: number | null) =>
    value === null || value === 0
      ? 'text-foreground'
      : value > 0
        ? 'text-financial-positive'
        : 'text-destructive';

  const currentText =
    lastValue === null
      ? '—'
      : metric === 'roi'
        ? (formatSignedPercent(lastValue) ?? '—')
        : metric === 'value'
          ? (formatUsd(lastValue) ?? '—')
          : formatSignedUsd(lastValue);

  let changeText = '';
  if (lastValue !== null && firstValue !== null) {
    if (metric === 'roi') {
      changeText = formatSignedPercent(lastValue) ?? '';
    } else {
      const delta = lastValue - firstValue;
      const deltaPct = firstValue !== 0 ? (lastValue / firstValue - 1) * 100 : null;
      const deltaValue = formatSignedUsd(delta);
      changeText =
        deltaPct !== null && metric === 'value'
          ? `${deltaValue} · ${formatSignedPercent(deltaPct)}`
          : deltaValue;
    }
  }

  const clipId = `group-perf-${groupId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-4',
        !embedded && 'bg-surface border-border-subtle rounded-xl border p-3 sm:p-4',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">{t('chartTitle')}</h2>
            <span className="text-muted-foreground text-xs">{t(RANGE_LABEL[range])}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span
              className={cn(
                'text-2xl leading-none font-semibold tabular-nums',
                metric === 'value' ? 'text-foreground' : positiveTone(lastValue),
              )}
            >
              {currentText}
            </span>
            {changeText ? (
              <span className="text-muted-foreground text-xs tabular-nums">
                {t('changeOverRange', {
                  value: changeText,
                  range: t(RANGE_LABEL[range]),
                })}
              </span>
            ) : null}
          </div>
        </div>

        <div className="border-input bg-background inline-flex overflow-hidden rounded-lg border">
          {(['pnl', 'roi', 'value'] as Metric[]).map((option) => {
            const disabled =
              option === 'pnl'
                ? !availability?.cumulative_realized_pnl
                : option === 'roi'
                  ? !availability?.roi
                  : !availability?.account_value;
            const active = metric === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => {
                  setMetric(option);
                  setHovered(null);
                }}
                className={cn(
                  'px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  disabled && 'cursor-not-allowed opacity-40 hover:bg-transparent',
                )}
              >
                {t(METRIC_LABEL[option])}
              </button>
            );
          })}
        </div>
      </div>

      {showLoading ? (
        <Skeleton className="h-56 w-full rounded-lg" />
      ) : !hasPoints || !data ? (
        <div className="text-muted-foreground flex h-56 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-sm">
          <span>{t('insufficientData')}</span>
          {(showStartsAt && firstPoint) || (data?.insufficient_data && data.from) ? (
            <span className="text-xs">
              {t('chartStartsAt')}{' '}
              {new Date(
                showStartsAt && firstPoint ? firstPoint.t : Date.parse(data?.from ?? ''),
              ).toLocaleDateString()}
            </span>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <div
              className="text-chart-axis flex h-56 w-16 shrink-0 flex-col justify-between text-right text-[10px] tabular-nums sm:text-[11px]"
              aria-hidden="true"
            >
              {yTicks.map((value, index) => (
                <span key={index}>{formatAxisValue(value, metric)}</span>
              ))}
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="h-56 w-full"
              role="img"
              aria-label={`${t('chartTitle')} — ${t(METRIC_LABEL[metric])} — ${t(RANGE_LABEL[range])}`}
              onMouseLeave={() => setHovered(null)}
            >
              {yTicks.map((value, index) => (
                <line
                  key={index}
                  x1={0}
                  x2={W}
                  y1={yOf(value)}
                  y2={yOf(value)}
                  className="stroke-chart-grid"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              ))}

              {metric === 'value' ? (
                <>
                  <path d={areaPath} className="fill-chart-1" fillOpacity={0.15} />
                  <path
                    d={linePath}
                    fill="none"
                    className="stroke-chart-1"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              ) : (
                <>
                  <defs>
                    <clipPath id={`${clipId}-above`}>
                      <rect x={0} y={0} width={W} height={Math.max(0, zeroY)} />
                    </clipPath>
                    <clipPath id={`${clipId}-below`}>
                      <rect x={0} y={zeroY} width={W} height={Math.max(0, H - zeroY)} />
                    </clipPath>
                  </defs>
                  <path
                    d={areaPath}
                    className="fill-financial-positive"
                    fillOpacity={0.16}
                    clipPath={`url(#${clipId}-above)`}
                  />
                  <path
                    d={areaPath}
                    className="fill-financial-negative"
                    fillOpacity={0.16}
                    clipPath={`url(#${clipId}-below)`}
                  />
                  <line
                    x1={0}
                    x2={W}
                    y1={zeroY}
                    y2={zeroY}
                    className="stroke-chart-crosshair"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={linePath}
                    fill="none"
                    className="stroke-financial-positive"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                    clipPath={`url(#${clipId}-above)`}
                  />
                  <path
                    d={linePath}
                    fill="none"
                    className="stroke-financial-negative"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                    clipPath={`url(#${clipId}-below)`}
                  />
                </>
              )}

              {hovered !== null && finitePoints[hovered] ? (
                <>
                  <line
                    x1={xOf(finitePoints[hovered].t)}
                    x2={xOf(finitePoints[hovered].t)}
                    y1={0}
                    y2={H}
                    className="stroke-chart-crosshair"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  {(() => {
                    const point = finitePoints[hovered];
                    if (point.v === null) return null;
                    const cx = xOf(point.t);
                    const cy = yOf(point.v);
                    const tooltipWidth = 132;
                    const tooltipHeight = 36;
                    const tooltipX = Math.max(0, Math.min(W - tooltipWidth - 4, cx + 8));
                    const tooltipY = Math.max(
                      0,
                      Math.min(H - tooltipHeight - 4, cy - tooltipHeight - 8),
                    );
                    return (
                      <g>
                        <rect
                          x={tooltipX}
                          y={tooltipY}
                          width={tooltipWidth}
                          height={tooltipHeight}
                          rx={4}
                          className="fill-chart-tooltip-bg stroke-chart-tooltip-border"
                          strokeWidth={1}
                        />
                        <text
                          x={tooltipX + 6}
                          y={tooltipY + 14}
                          fontSize="10"
                          className="fill-chart-tooltip-text"
                        >
                          {new Date(point.t).toLocaleString()}
                        </text>
                        <text
                          x={tooltipX + 6}
                          y={tooltipY + 28}
                          fontSize="11"
                          className={
                            metric === 'value'
                              ? 'fill-chart-1'
                              : (point.v ?? 0) >= 0
                                ? 'fill-financial-positive'
                                : 'fill-financial-negative'
                          }
                        >
                          {formatPointValue(point.v, metric)}
                        </text>
                      </g>
                    );
                  })()}
                </>
              ) : null}

              {finitePoints.map((point, index) => (
                <circle
                  key={`${point.iso}-${index}`}
                  cx={xOf(point.t)}
                  cy={yOf(point.v as number)}
                  r={8}
                  className="fill-transparent"
                  tabIndex={0}
                  role="presentation"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                />
              ))}
            </svg>
          </div>

          <div className="flex gap-2">
            <div className="w-16 shrink-0" aria-hidden="true" />
            <div className="text-chart-axis flex w-full justify-between text-[10px] tabular-nums sm:text-[11px]">
              {xTickPoints.map((point) => (
                <span key={point.iso}>{formatAxisTime(point.iso, range, data.granularity)}</span>
              ))}
            </div>
          </div>

          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            {metric === 'roi' ? <span>{t('roiSinceStart')}</span> : null}
            {showStartsAt && firstPoint ? (
              <span>
                {t('chartStartsAt')} {new Date(firstPoint.t).toLocaleDateString()}
              </span>
            ) : null}
            {data.partial || data.missing_wallets > 0 ? (
              <span>
                {t('partialData')}
                {data.missing_wallets > 0
                  ? ` · ${data.missing_wallets} ${t('missingWallets')}`
                  : ''}
              </span>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}

export default GroupPerformanceChart;
