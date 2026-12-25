import { NextResponse } from 'next/server';
import { fetchKlines, MarketDataError, parseKlineQuery } from '@/lib/market-data';

export const dynamic = 'force-dynamic';

function errorResponse(err: unknown) {
  if (err instanceof MarketDataError) {
    const status = err.code === 'upstream_error' ? 502 : 400;
    return NextResponse.json(
      { error: { code: err.code, message: err.message } },
      { status, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return NextResponse.json(
    { error: { code: 'upstream_error', message: 'Unexpected market data error' } },
    { status: 502, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function GET(request: Request) {
  try {
    const { venue, symbol, timeframe, limit } = parseKlineQuery(new URL(request.url).searchParams);
    const candles = await fetchKlines(venue, symbol, timeframe, limit);
    return NextResponse.json({ candles }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return errorResponse(err);
  }
}
