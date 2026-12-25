import type { Candle, MarketTimeframe } from '@/types/market';

export const MARKET_TIMEFRAMES: readonly MarketTimeframe[] = [
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
];

export const DEFAULT_KLINE_LIMIT = 500;
export const MIN_KLINE_LIMIT = 10;
export const MAX_KLINE_LIMIT = 1000;

export type MarketErrorCode = 'unsupported_venue' | 'invalid_params' | 'upstream_error';

export class MarketDataError extends Error {
  constructor(
    public code: MarketErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'MarketDataError';
  }
}

const SUPPORTED_VENUE_CODES = new Set(['binance', 'hyperliquid', 'extended']);

export const DEFAULT_VENUE_SYMBOLS: Record<string, string> = {
  binance: 'BTCUSDT',
  hyperliquid: 'BTC',
  extended: 'BTC-USD',
};

const BINANCE_BASE = 'https://fapi.binance.com';
const HYPERLIQUID_BASE = 'https://api.hyperliquid.xyz';
const EXTENDED_BASE = 'https://api.starknet.extended.exchange/api/v1';
const UPSTREAM_TIMEOUT_MS = 10_000;

const TIMEFRAME_MS: Record<MarketTimeframe, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
};

const EXTENDED_INTERVALS: Record<MarketTimeframe, string> = {
  '1m': 'PT1M',
  '5m': 'PT5M',
  '15m': 'PT15M',
  '30m': 'PT30M',
  '1h': 'PT1H',
  '4h': 'PT4H',
  '1d': 'P1D',
};

const SYMBOL_PATTERN = /^[A-Za-z0-9._-]{1,32}$/;

export function isSupportedVenue(venue: string): boolean {
  return SUPPORTED_VENUE_CODES.has(venue.trim().toLowerCase());
}

export function isMarketTimeframe(value: string): value is MarketTimeframe {
  return (MARKET_TIMEFRAMES as readonly string[]).includes(value);
}

export function parseKlineQuery(params: URLSearchParams): {
  venue: string;
  symbol: string;
  timeframe: MarketTimeframe;
  limit: number;
} {
  const venue = (params.get('venue') ?? '').trim().toLowerCase();
  if (!venue) throw new MarketDataError('invalid_params', 'venue is required');
  if (!isSupportedVenue(venue)) {
    throw new MarketDataError('unsupported_venue', `venue "${venue}" is not supported`);
  }
  const symbol = (params.get('symbol') ?? '').trim();
  if (!SYMBOL_PATTERN.test(symbol)) {
    throw new MarketDataError('invalid_params', 'symbol is invalid');
  }
  const timeframe = (params.get('timeframe') ?? '').trim();
  if (!isMarketTimeframe(timeframe)) {
    throw new MarketDataError('invalid_params', 'timeframe is invalid');
  }
  const rawLimit = Number(params.get('limit') ?? DEFAULT_KLINE_LIMIT);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(MAX_KLINE_LIMIT, Math.max(MIN_KLINE_LIMIT, Math.trunc(rawLimit)))
    : DEFAULT_KLINE_LIMIT;
  return { venue, symbol, timeframe, limit };
}

export function parseSymbolsQuery(params: URLSearchParams): { venue: string } {
  const venue = (params.get('venue') ?? '').trim().toLowerCase();
  if (!venue) throw new MarketDataError('invalid_params', 'venue is required');
  if (!isSupportedVenue(venue)) {
    throw new MarketDataError('unsupported_venue', `venue "${venue}" is not supported`);
  }
  return { venue };
}

interface RawCandle {
  time: unknown;
  open: unknown;
  high: unknown;
  low: unknown;
  close: unknown;
  volume: unknown;
}

function toNumber(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeCandles(rows: Array<RawCandle | null>): Candle[] {
  const byTime = new Map<number, Candle>();
  for (const row of rows) {
    if (!row) continue;
    const timeMs = toNumber(row.time);
    const open = toNumber(row.open);
    const high = toNumber(row.high);
    const low = toNumber(row.low);
    const close = toNumber(row.close);
    const volume = toNumber(row.volume) ?? 0;
    if (timeMs === null || open === null || high === null || low === null || close === null) {
      continue;
    }
    const time = Math.floor(timeMs / 1000);
    byTime.set(time, { time, open, high, low, close, volume });
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

export function parseBinanceKlines(payload: unknown): Candle[] {
  if (!Array.isArray(payload)) {
    throw new MarketDataError('upstream_error', 'Unexpected Binance klines response');
  }
  const rows = payload.map((entry): RawCandle | null => {
    if (!Array.isArray(entry)) return null;
    const [openTime, open, high, low, close, volume] = entry as unknown[];
    return { time: openTime, open, high, low, close, volume };
  });
  return normalizeCandles(rows);
}

export function parseBinanceSymbols(payload: unknown): string[] {
  const symbols = (payload as { symbols?: unknown } | null)?.symbols;
  if (!Array.isArray(symbols)) return [];
  const out: string[] = [];
  for (const entry of symbols as Array<Record<string, unknown>>) {
    if (!entry || typeof entry.symbol !== 'string') continue;
    if (entry.status !== 'TRADING') continue;
    if (entry.contractType !== 'PERPETUAL') continue;
    if (entry.quoteAsset !== 'USDT') continue;
    out.push(entry.symbol);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

export function parseHyperliquidCandles(payload: unknown): Candle[] {
  if (!Array.isArray(payload)) {
    throw new MarketDataError('upstream_error', 'Unexpected Hyperliquid candles response');
  }
  const rows = payload.map((entry): RawCandle | null => {
    if (!entry || typeof entry !== 'object') return null;
    const item = entry as Record<string, unknown>;
    return {
      time: item.T ?? item.t,
      open: item.o,
      high: item.h,
      low: item.l,
      close: item.c,
      volume: item.v,
    };
  });
  return normalizeCandles(rows);
}

export function parseHyperliquidSymbols(payload: unknown): string[] {
  const universe = (payload as { universe?: unknown } | null)?.universe;
  if (!Array.isArray(universe)) return [];
  const out: string[] = [];
  for (const entry of universe as Array<Record<string, unknown>>) {
    if (!entry || typeof entry.name !== 'string') continue;
    out.push(entry.name);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

export function parseExtendedCandles(payload: unknown): Candle[] {
  const body = payload as { status?: unknown; data?: unknown } | null;
  if (!body || body.status !== 'OK' || !Array.isArray(body.data)) {
    throw new MarketDataError('upstream_error', 'Unexpected Extended candles response');
  }
  const rows = body.data.map((entry): RawCandle | null => {
    if (!entry || typeof entry !== 'object') return null;
    const item = entry as Record<string, unknown>;
    return {
      time: item.T,
      open: item.o,
      high: item.h,
      low: item.l,
      close: item.c,
      volume: item.v,
    };
  });
  return normalizeCandles(rows);
}

export function parseExtendedSymbols(payload: unknown): string[] {
  const body = payload as { status?: unknown; data?: unknown } | null;
  if (!body || body.status !== 'OK' || !Array.isArray(body.data)) return [];
  const out: string[] = [];
  for (const entry of body.data as Array<Record<string, unknown>>) {
    if (!entry || typeof entry.name !== 'string') continue;
    if (entry.active === false) continue;
    if (typeof entry.type === 'string' && entry.type.toUpperCase() !== 'PERPETUAL') continue;
    out.push(entry.name);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

export async function fetchKlines(
  venue: string,
  symbol: string,
  timeframe: MarketTimeframe,
  limit: number = DEFAULT_KLINE_LIMIT,
  fetchImpl: typeof fetch = fetch,
): Promise<Candle[]> {
  const code = venue.trim().toLowerCase();
  if (!isSupportedVenue(code)) {
    throw new MarketDataError('unsupported_venue', `venue "${venue}" is not supported`);
  }
  const json = (url: string, init?: RequestInit) => fetchJsonWith(fetchImpl, url, init);

  if (code === 'binance') {
    const query = new URLSearchParams({
      symbol,
      interval: timeframe,
      limit: String(limit),
    });
    const payload = await json(`${BINANCE_BASE}/fapi/v1/klines?${query.toString()}`);
    return parseBinanceKlines(payload);
  }

  if (code === 'hyperliquid') {
    const endTime = Date.now();
    const startTime = endTime - limit * TIMEFRAME_MS[timeframe];
    const payload = await json(`${HYPERLIQUID_BASE}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'candleSnapshot',
        req: { coin: symbol, interval: timeframe, startTime, endTime },
      }),
    });
    return parseHyperliquidCandles(payload);
  }

  const query = new URLSearchParams({
    interval: EXTENDED_INTERVALS[timeframe],
    limit: String(limit),
  });
  const payload = await json(
    `${EXTENDED_BASE}/info/candles/${encodeURIComponent(symbol)}/trades?${query.toString()}`,
  );
  return parseExtendedCandles(payload);
}

export async function fetchSymbols(
  venue: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const code = venue.trim().toLowerCase();
  if (!isSupportedVenue(code)) {
    throw new MarketDataError('unsupported_venue', `venue "${venue}" is not supported`);
  }
  if (code === 'binance') {
    const payload = await fetchJsonWith(fetchImpl, `${BINANCE_BASE}/fapi/v1/exchangeInfo`);
    return parseBinanceSymbols(payload);
  }
  if (code === 'hyperliquid') {
    const payload = await fetchJsonWith(fetchImpl, `${HYPERLIQUID_BASE}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'meta' }),
    });
    return parseHyperliquidSymbols(payload);
  }
  const payload = await fetchJsonWith(fetchImpl, `${EXTENDED_BASE}/info/markets`);
  return parseExtendedSymbols(payload);
}

async function fetchJsonWith(
  fetchImpl: typeof fetch,
  url: string,
  init?: RequestInit,
): Promise<unknown> {
  const signal =
    fetchImpl === fetch && typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
      ? AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
      : init?.signal;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'HyperScanAI/1.0',
        ...(init?.headers ?? {}),
      },
      signal,
      cache: 'no-store',
    });
  } catch (err) {
    throw new MarketDataError(
      'upstream_error',
      `Upstream request failed: ${err instanceof Error ? err.message : 'unknown error'}`,
    );
  }
  if (!response.ok) {
    throw new MarketDataError('upstream_error', `Upstream responded with ${response.status}`);
  }
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new MarketDataError('upstream_error', 'Upstream returned invalid JSON');
  }
}
