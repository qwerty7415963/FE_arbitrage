import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_VENUE_SYMBOLS,
  MARKET_TIMEFRAMES,
  MarketDataError,
  fetchKlines,
  fetchSymbols,
  isSupportedVenue,
  parseBinanceKlines,
  parseBinanceSymbols,
  parseExtendedCandles,
  parseExtendedSymbols,
  parseHyperliquidCandles,
  parseHyperliquidSymbols,
  parseKlineQuery,
  parseSymbolsQuery,
} from '@/lib/market-data';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('market-data query parsing', () => {
  it('parses a valid kline query and clamps limit', () => {
    const parsed = parseKlineQuery(
      new URLSearchParams({
        venue: ' Binance ',
        symbol: 'BTCUSDT',
        timeframe: '1h',
        limit: '9999',
      }),
    );
    expect(parsed).toEqual({ venue: 'binance', symbol: 'BTCUSDT', timeframe: '1h', limit: 1000 });
  });

  it('rejects unsupported venues with unsupported_venue', () => {
    try {
      parseKlineQuery(
        new URLSearchParams({ venue: 'variational', symbol: 'BTC', timeframe: '1h' }),
      );
      throw new Error('expected throw');
    } catch (err) {
      expect(err).toBeInstanceOf(MarketDataError);
      expect((err as MarketDataError).code).toBe('unsupported_venue');
    }
  });

  it('rejects invalid symbol and timeframe', () => {
    expect(() =>
      parseKlineQuery(
        new URLSearchParams({ venue: 'binance', symbol: 'BTC/USDT', timeframe: '1h' }),
      ),
    ).toThrow(MarketDataError);
    expect(() =>
      parseKlineQuery(
        new URLSearchParams({ venue: 'binance', symbol: 'BTCUSDT', timeframe: '2h' }),
      ),
    ).toThrow(MarketDataError);
  });

  it('parses symbols query and venue support', () => {
    expect(parseSymbolsQuery(new URLSearchParams({ venue: 'extended' }))).toEqual({
      venue: 'extended',
    });
    expect(isSupportedVenue('HYPERLIQUID')).toBe(true);
    expect(isSupportedVenue('variational')).toBe(false);
    expect(MARKET_TIMEFRAMES).toEqual(['1m', '5m', '15m', '30m', '1h', '4h', '1d']);
    expect(DEFAULT_VENUE_SYMBOLS.extended).toBe('BTC-USD');
  });
});

describe('market-data parsers', () => {
  it('normalizes Binance klines into ascending candles in seconds', () => {
    const candles = parseBinanceKlines([
      [1700003600000, '101', '103', '100', '102', '12.5'],
      [1700000000000, '100', '102', '99', '101', '10'],
      ['bad-row'],
      [1700000000000, '100', '102', '99', '101.5', '11'],
    ]);
    expect(candles).toEqual([
      { time: 1700000000, open: 100, high: 102, low: 99, close: 101.5, volume: 11 },
      { time: 1700003600, open: 101, high: 103, low: 100, close: 102, volume: 12.5 },
    ]);
  });

  it('filters Binance symbols to trading USDT perpetuals', () => {
    const symbols = parseBinanceSymbols({
      symbols: [
        { symbol: 'ETHUSDT', status: 'TRADING', contractType: 'PERPETUAL', quoteAsset: 'USDT' },
        { symbol: 'BTCUSDT', status: 'TRADING', contractType: 'PERPETUAL', quoteAsset: 'USDT' },
        { symbol: 'OLDUSDT', status: 'SETTLING', contractType: 'PERPETUAL', quoteAsset: 'USDT' },
        { symbol: 'BTCUSDC', status: 'TRADING', contractType: 'PERPETUAL', quoteAsset: 'USDC' },
      ],
    });
    expect(symbols).toEqual(['BTCUSDT', 'ETHUSDT']);
  });

  it('normalizes Hyperliquid candles and symbols', () => {
    const candles = parseHyperliquidCandles([
      { T: 1700003600000, o: '1', h: '3', l: '0.5', c: '2', v: '7' },
      { T: 1700000000000, o: '1', h: '2', l: '0.5', c: '1.5', v: '5' },
    ]);
    expect(candles.map((candle) => candle.time)).toEqual([1700000000, 1700003600]);
    expect(candles[1]).toEqual({
      time: 1700003600,
      open: 1,
      high: 3,
      low: 0.5,
      close: 2,
      volume: 7,
    });
    expect(parseHyperliquidSymbols({ universe: [{ name: 'ETH' }, { name: 'BTC' }] })).toEqual([
      'BTC',
      'ETH',
    ]);
  });

  it('normalizes Extended candles in ascending order and rejects error payloads', () => {
    const candles = parseExtendedCandles({
      status: 'OK',
      data: [
        { T: 1700003600000, o: '101', h: '103', l: '100', c: '102', v: '12' },
        { T: 1700000000000, o: '100', h: '102', l: '99', c: '101', v: '10' },
      ],
    });
    expect(candles.map((candle) => candle.time)).toEqual([1700000000, 1700003600]);
    expect(() => parseExtendedCandles({ status: 'ERROR', data: [] })).toThrow(MarketDataError);
    const symbols = parseExtendedSymbols({
      status: 'OK',
      data: [
        { name: 'ETH-USD', active: true, type: 'PERPETUAL' },
        { name: 'BTC-USD', active: true, type: 'PERPETUAL' },
        { name: 'SOL-USD', active: false, type: 'PERPETUAL' },
        { name: 'BTC-SPOT', active: true, type: 'SPOT' },
      ],
    });
    expect(symbols).toEqual(['BTC-USD', 'ETH-USD']);
  });
});

describe('market-data upstream adapters', () => {
  it('fetches Binance klines with the expected endpoint', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse([[1700000000000, '100', '102', '99', '101', '10']]),
    );
    const candles = await fetchKlines('binance', 'BTCUSDT', '1h', 100, fetchImpl as typeof fetch);
    expect(candles).toHaveLength(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=100',
    );
    expect(init.method).toBeUndefined();
  });

  it('fetches Hyperliquid candles via POST /info', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse([{ T: 1700000000000, o: '1', h: '2', l: '0.5', c: '1.5', v: '5' }]),
    );
    const candles = await fetchKlines('hyperliquid', 'BTC', '1h', 100, fetchImpl as typeof fetch);
    expect(candles[0].close).toBe(1.5);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.hyperliquid.xyz/info');
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body)) as {
      type: string;
      req: { coin: string; interval: string };
    };
    expect(body.type).toBe('candleSnapshot');
    expect(body.req.coin).toBe('BTC');
    expect(body.req.interval).toBe('1h');
  });

  it('fetches Extended candles with ISO interval and User-Agent', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        status: 'OK',
        data: [{ T: 1700000000000, o: '100', h: '102', l: '99', c: '101', v: '10' }],
      }),
    );
    const candles = await fetchKlines('extended', 'BTC-USD', '4h', 50, fetchImpl as typeof fetch);
    expect(candles).toHaveLength(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://api.starknet.extended.exchange/api/v1/info/candles/BTC-USD/trades?interval=PT4H&limit=50',
    );
    expect((init.headers as Record<string, string>)['User-Agent']).toBe('HyperScanAI/1.0');
  });

  it('fetches symbols per venue', async () => {
    const binanceFetch = vi.fn(async () =>
      jsonResponse({
        symbols: [
          { symbol: 'BTCUSDT', status: 'TRADING', contractType: 'PERPETUAL', quoteAsset: 'USDT' },
        ],
      }),
    );
    await expect(fetchSymbols('binance', binanceFetch as typeof fetch)).resolves.toEqual([
      'BTCUSDT',
    ]);

    const hlFetch = vi.fn(async () => jsonResponse({ universe: [{ name: 'BTC' }] }));
    await expect(fetchSymbols('hyperliquid', hlFetch as typeof fetch)).resolves.toEqual(['BTC']);

    const extendedFetch = vi.fn(async () =>
      jsonResponse({
        status: 'OK',
        data: [{ name: 'BTC-USD', active: true, type: 'PERPETUAL' }],
      }),
    );
    await expect(fetchSymbols('extended', extendedFetch as typeof fetch)).resolves.toEqual([
      'BTC-USD',
    ]);
  });

  it('throws upstream_error on non-OK upstream responses', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ message: 'boom' }, 500));
    await expect(
      fetchKlines('binance', 'BTCUSDT', '1h', 100, fetchImpl as typeof fetch),
    ).rejects.toMatchObject({ code: 'upstream_error' });
  });

  it('rejects unsupported venues before hitting the network', async () => {
    const fetchImpl = vi.fn();
    await expect(
      fetchKlines('variational', 'BTC-PERP', '1h', 100, fetchImpl as typeof fetch),
    ).rejects.toMatchObject({ code: 'unsupported_venue' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
