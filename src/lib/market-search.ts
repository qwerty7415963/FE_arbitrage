export interface MarketPair {
  venueCode: string;
  venueName: string;
  symbol: string;
}

const POPULAR_BASES = ['BTC', 'ETH', 'SOL'];

function popularity(symbol: string): number {
  const upper = symbol.toUpperCase();
  const index = POPULAR_BASES.findIndex((base) => upper.startsWith(base));
  return index === -1 ? POPULAR_BASES.length : index;
}

export function filterMarketPairs(
  pairs: readonly MarketPair[],
  rawQuery: string,
  limit = 60,
): MarketPair[] {
  const query = rawQuery.trim().toLowerCase();

  if (!query) {
    return [...pairs]
      .sort(
        (a, b) =>
          popularity(a.symbol) - popularity(b.symbol) ||
          a.symbol.length - b.symbol.length ||
          a.symbol.localeCompare(b.symbol) ||
          a.venueCode.localeCompare(b.venueCode),
      )
      .slice(0, limit);
  }

  const tokens = query.split(/\s+/).filter(Boolean);
  const scored: Array<{ pair: MarketPair; score: number }> = [];

  for (const pair of pairs) {
    const symbol = pair.symbol.toLowerCase();
    const venue = `${pair.venueName} ${pair.venueCode}`.toLowerCase();
    const haystack = `${symbol} ${venue}`;
    if (!tokens.every((token) => haystack.includes(token))) continue;

    let score = 0;
    if (symbol === query) score += 1000;
    else if (symbol.startsWith(query)) score += 600;
    else if (symbol.includes(query)) score += 400;
    if (venue.startsWith(query)) score += 200;
    else if (venue.includes(query)) score += 100;
    if (tokens.length === 1 && query.length === 1) {
      score += (POPULAR_BASES.length - popularity(pair.symbol)) * 5;
    }
    score -= Math.min(symbol.length, 40);
    scored.push({ pair, score });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.pair.symbol.localeCompare(b.pair.symbol) ||
      a.pair.venueCode.localeCompare(b.pair.venueCode),
  );

  return scored.slice(0, limit).map((entry) => entry.pair);
}
