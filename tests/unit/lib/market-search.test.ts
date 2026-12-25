import { describe, expect, it } from 'vitest';
import { filterMarketPairs, type MarketPair } from '@/lib/market-search';

const PAIRS: MarketPair[] = [
  { venueCode: 'binance', venueName: 'Binance', symbol: 'BTCUSDT' },
  { venueCode: 'binance', venueName: 'Binance', symbol: 'ETHUSDT' },
  { venueCode: 'binance', venueName: 'Binance', symbol: 'SOLUSDT' },
  { venueCode: 'binance', venueName: 'Binance', symbol: 'WIFUSDT' },
  { venueCode: 'hyperliquid', venueName: 'Hyperliquid', symbol: 'BTC' },
  { venueCode: 'hyperliquid', venueName: 'Hyperliquid', symbol: 'ETH' },
  { venueCode: 'extended', venueName: 'Extended', symbol: 'BTC-USD' },
  { venueCode: 'extended', venueName: 'Extended', symbol: 'ETH-USD' },
];

describe('filterMarketPairs', () => {
  it('returns popular pairs first for an empty query', () => {
    const results = filterMarketPairs(PAIRS, '   ');
    expect(results.slice(0, 3).map((pair) => pair.symbol)).toEqual(['BTC', 'BTC-USD', 'BTCUSDT']);
    expect(results[results.length - 1].symbol).toBe('WIFUSDT');
  });

  it('matches a symbol substring across venues', () => {
    const results = filterMarketPairs(PAIRS, 'eth');
    expect(results.map((pair) => `${pair.venueCode}:${pair.symbol}`)).toEqual([
      'hyperliquid:ETH',
      'extended:ETH-USD',
      'binance:ETHUSDT',
    ]);
  });

  it('ranks exact symbol matches first', () => {
    const results = filterMarketPairs(PAIRS, 'BTC');
    expect(results[0]).toEqual({
      venueCode: 'hyperliquid',
      venueName: 'Hyperliquid',
      symbol: 'BTC',
    });
    expect(results.map((pair) => pair.symbol)).toEqual(['BTC', 'BTC-USD', 'BTCUSDT']);
  });

  it('supports venue tokens combined with symbol tokens', () => {
    const results = filterMarketPairs(PAIRS, 'binance btc');
    expect(results).toEqual([{ venueCode: 'binance', venueName: 'Binance', symbol: 'BTCUSDT' }]);
    const byVenue = filterMarketPairs(PAIRS, 'hyperliquid');
    expect(byVenue.every((pair) => pair.venueCode === 'hyperliquid')).toBe(true);
  });

  it('returns no results for an unknown query and respects the limit', () => {
    expect(filterMarketPairs(PAIRS, 'zzz')).toEqual([]);
    expect(filterMarketPairs(PAIRS, '', 2)).toHaveLength(2);
  });

  it('does not mutate the input list', () => {
    const snapshot = PAIRS.map((pair) => pair.symbol);
    filterMarketPairs(PAIRS, '');
    expect(PAIRS.map((pair) => pair.symbol)).toEqual(snapshot);
  });
});
