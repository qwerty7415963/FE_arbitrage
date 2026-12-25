'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  createChart,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useThemeStore } from '@/lib/stores/theme';
import { formatCompactNumber, formatPrice } from '@/lib/market-format';
import type { Candle } from '@/types/market';

interface ChartColors {
  grid: string;
  axis: string;
  crosshair: string;
  tooltipBg: string;
  positive: string;
  negative: string;
  volume: string;
}

function readChartColors(): ChartColors {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  return {
    grid: read('--chart-grid', 'rgba(148, 160, 141, 0.16)'),
    axis: read('--chart-axis', '#929A8D'),
    crosshair: read('--chart-crosshair', '#929A8D'),
    tooltipBg: read('--chart-tooltip-bg', '#242A24'),
    positive: read('--financial-positive', '#6DCE91'),
    negative: read('--financial-negative', '#F07878'),
    volume: read('--chart-volume', 'rgba(193, 243, 107, 0.24)'),
  };
}

function chartLayoutOptions(colors: ChartColors) {
  const fontFamily = getComputedStyle(document.body).fontFamily || 'sans-serif';
  return {
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      textColor: colors.axis,
      fontFamily,
      fontSize: 11,
    },
    grid: {
      vertLines: { color: colors.grid },
      horzLines: { color: colors.grid },
    },
    rightPriceScale: {
      borderColor: colors.grid,
      scaleMargins: { top: 0.08, bottom: 0.24 },
    },
    timeScale: {
      borderColor: colors.grid,
      timeVisible: true,
      secondsVisible: false,
    },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: {
        color: colors.crosshair,
        width: 1 as const,
        style: LineStyle.Dashed,
        labelBackgroundColor: colors.tooltipBg,
      },
      horzLine: {
        color: colors.crosshair,
        width: 1 as const,
        style: LineStyle.Dashed,
        labelBackgroundColor: colors.tooltipBg,
      },
    },
  };
}

function candlestickOptions(colors: ChartColors) {
  return {
    upColor: colors.positive,
    downColor: colors.negative,
    borderUpColor: colors.positive,
    borderDownColor: colors.negative,
    wickUpColor: colors.positive,
    wickDownColor: colors.negative,
  };
}

interface LegendState {
  candle: Candle;
}

export function PriceChart({ candles }: { candles: Candle[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const candlesRef = useRef<Candle[]>(candles);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const [legend, setLegend] = useState<LegendState | null>(() => {
    const last = candles[candles.length - 1];
    return last ? { candle: last } : null;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const colors = readChartColors();
    const chart = createChart(container, {
      autoSize: true,
      ...chartLayoutOptions(colors),
    });
    const candleSeries = chart.addSeries(CandlestickSeries, candlestickOptions(colors));
    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        const last = candlesRef.current[candlesRef.current.length - 1];
        setLegend(last ? { candle: last } : null);
        return;
      }
      const time = param.time as number;
      const found = candlesRef.current.find((candle) => candle.time === time);
      if (found) setLegend({ candle: found });
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    return () => {
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    candlesRef.current = candles;
    if (!chart || !candleSeries || !volumeSeries) return;

    const colors = readChartColors();
    candleSeries.setData(
      candles.map((candle): CandlestickData => ({
        time: candle.time as UTCTimestamp,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      })),
    );
    volumeSeries.setData(
      candles.map((candle) => ({
        time: candle.time as UTCTimestamp,
        value: candle.volume,
        color: colors.volume,
      })),
    );
    chart.timeScale().fitContent();
    const last = candles[candles.length - 1];
    setLegend(last ? { candle: last } : null);
  }, [candles]);

  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!chart || !candleSeries || !volumeSeries) return;
    const colors = readChartColors();
    chart.applyOptions(chartLayoutOptions(colors));
    candleSeries.applyOptions(candlestickOptions(colors));
    volumeSeries.setData(
      candlesRef.current.map((candle) => ({
        time: candle.time as UTCTimestamp,
        value: candle.volume,
        color: colors.volume,
      })),
    );
  }, [resolvedTheme]);

  const shown = legend?.candle;
  const bullish = shown ? shown.close >= shown.open : true;

  return (
    <div className="relative h-full w-full">
      <div className="pointer-events-none absolute top-2 left-2 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
        <span className="text-muted-foreground font-medium">
          {shown ? formatPrice(shown.open) : '—'}
        </span>
        <span className="text-muted-foreground">H {shown ? formatPrice(shown.high) : '—'}</span>
        <span className="text-muted-foreground">L {shown ? formatPrice(shown.low) : '—'}</span>
        <span className="text-muted-foreground">
          C{' '}
          <span className={bullish ? 'text-financial-positive' : 'text-financial-negative'}>
            {shown ? formatPrice(shown.close) : '—'}
          </span>
        </span>
        <span className="text-muted-foreground">
          V {shown ? formatCompactNumber(shown.volume) : '—'}
        </span>
      </div>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
