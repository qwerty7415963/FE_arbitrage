'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { formatDateTimeUtc, formatUsd } from '@/lib/trader-format';
import { formatChartAxisTime, normalizeEquityPoints } from '@/lib/strategy-bot';
import type { BacktestEquityPoint } from '@/types/strategy-bot';

const W = 640;
const H = 220;
const Y_TICKS = 5;
const X_TICKS = 5;

function tickIndexes(length: number, count: number): number[] {
  if (length === 0) return [];
  if (length <= count) return Array.from({ length }, (_, index) => index);
  return Array.from({ length: count }, (_, index) =>
    Math.round((index * (length - 1)) / (count - 1)),
  );
}

export function EquityChart({ points }: { points: BacktestEquityPoint[] }) {
  const t = useTranslations('strategyBot');
  const [hovered, setHovered] = useState<number | null>(null);
  const data = useMemo(() => normalizeEquityPoints(points), [points]);

  if (data.length === 0) {
    return (
      <div className="text-muted-foreground flex h-56 items-center justify-center rounded-lg border border-dashed text-sm">
        {t('equityEmpty')}
      </div>
    );
  }

  const values = data.map((point) => point.equity);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max === min) {
    const delta = Math.abs(max) > 0 ? Math.abs(max) * 0.01 : 1;
    min -= delta;
    max += delta;
  }
  const pad = (max - min) * 0.08;
  min -= pad;
  max += pad;

  const tMin = data[0].time;
  const tMax = data[data.length - 1].time;
  const xOf = (time: number) => (tMax === tMin ? W / 2 : ((time - tMin) / (tMax - tMin)) * W);
  const yOf = (value: number) => H - ((value - min) / (max - min)) * H;

  const coords = data.map((point) => ({
    x: xOf(point.time),
    y: yOf(point.equity),
  }));
  const linePath = coords
    .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x} ${coord.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${H} L ${coords[0].x} ${H} Z`;

  const yTicks = Array.from(
    { length: Y_TICKS },
    (_, index) => max - ((max - min) * index) / (Y_TICKS - 1),
  );
  const xTickPoints = tickIndexes(data.length, X_TICKS)
    .map((index) => data[index])
    .filter(Boolean);

  const hoveredPoint = hovered !== null ? data[hovered] : null;
  const hoveredCoord = hovered !== null ? coords[hovered] : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <div
          className="text-chart-axis flex h-56 w-20 shrink-0 flex-col justify-between text-right text-[10px] tabular-nums sm:text-[11px]"
          aria-hidden="true"
        >
          {yTicks.map((value, index) => (
            <span key={index}>{formatUsd(value) ?? ''}</span>
          ))}
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-56 w-full"
          role="img"
          aria-label={t('equityTitle')}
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

          <path d={areaPath} className="fill-chart-1" fillOpacity={0.15} />
          <path
            d={linePath}
            fill="none"
            className="stroke-chart-1"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />

          {hoveredCoord && hoveredPoint ? (
            <>
              <line
                x1={hoveredCoord.x}
                x2={hoveredCoord.x}
                y1={0}
                y2={H}
                className="stroke-chart-crosshair"
                strokeWidth={1}
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
              {(() => {
                const tooltipWidth = 148;
                const tooltipHeight = 36;
                const tooltipX = Math.max(0, Math.min(W - tooltipWidth - 4, hoveredCoord.x + 8));
                const tooltipY = Math.max(
                  0,
                  Math.min(H - tooltipHeight - 4, hoveredCoord.y - tooltipHeight - 8),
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
                      {formatDateTimeUtc(hoveredPoint.ts) ?? hoveredPoint.ts}
                    </text>
                    <text x={tooltipX + 6} y={tooltipY + 28} fontSize="11" className="fill-chart-1">
                      {formatUsd(hoveredPoint.equity) ?? '—'}
                    </text>
                  </g>
                );
              })()}
            </>
          ) : null}

          {coords.map((coord, index) => (
            <circle
              key={`${data[index].ts}-${index}`}
              cx={coord.x}
              cy={coord.y}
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
        <div className="w-20 shrink-0" aria-hidden="true" />
        <div className="text-chart-axis flex w-full justify-between text-[10px] tabular-nums sm:text-[11px]">
          {xTickPoints.map((point) => (
            <span key={point.ts}>{formatChartAxisTime(point.ts)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
