import type { Candle, MarketTimeframe } from '@/types/market';

export class MarketClientError extends Error {
  constructor(
    public code: string,
    public status: number,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'MarketClientError';
  }
}

async function request<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    throw new MarketClientError('network', 0);
  }
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;
  if (!response.ok) {
    throw new MarketClientError(
      body?.error?.code ?? 'upstream_error',
      response.status,
      body?.error?.message,
    );
  }
  return body as T;
}

export async function getMarketSymbols(venue: string): Promise<string[]> {
  const params = new URLSearchParams({ venue });
  const body = await request<{ symbols: string[] }>(`/api/market/symbols?${params.toString()}`);
  return body.symbols ?? [];
}

export async function getMarketKlines(params: {
  venue: string;
  symbol: string;
  timeframe: MarketTimeframe;
  limit?: number;
}): Promise<Candle[]> {
  const search = new URLSearchParams({
    venue: params.venue,
    symbol: params.symbol,
    timeframe: params.timeframe,
  });
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  const body = await request<{ candles: Candle[] }>(`/api/market/klines?${search.toString()}`);
  return body.candles ?? [];
}
