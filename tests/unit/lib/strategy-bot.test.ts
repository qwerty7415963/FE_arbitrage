import { describe, it, expect } from 'vitest';
import {
  buildBacktestRequest,
  buildStartSessionInput,
  datetimeLocalToUtcIso,
  defaultBacktestRange,
  formatChartAxisTime,
  formatMaxDrawdown,
  formatMetricRatio,
  formatTotalReturn,
  formatTradeCount,
  formatWinRate,
  isValidTimeframe,
  isValidUuid,
  normalizeEquityPoints,
  paramsToRows,
  rowsToParams,
  runStatusLabelKey,
  runStatusSeverity,
  sessionStatusLabelKey,
  sessionStatusSeverity,
  sideLabelKey,
  strategyModeLabelKey,
  strategyStatusLabelKey,
  strategyStatusSeverity,
  type BacktestFormValues,
} from '@/lib/strategy-bot';
import {
  SB_INSTRUMENT_ID,
  SB_VENUE_ACCOUNT_ID,
  SB_VENUE_ID,
  sampleBacktestEquity,
} from '../../fixtures/strategy-bot/sample';

function validBacktestForm(overrides: Partial<BacktestFormValues> = {}): BacktestFormValues {
  return {
    venue_id: SB_VENUE_ID,
    instrument_id: SB_INSTRUMENT_ID,
    symbol: 'BTCUSDT',
    timeframe: '1h',
    from: '2026-12-01T00:00',
    to: '2026-12-08T00:00',
    initial_equity: '10000',
    fee_model: 'venue',
    slippage_model: 'bps',
    slippage_bps: '',
    ...overrides,
  };
}

describe('strategy-bot helpers', () => {
  it('validates UUIDs', () => {
    expect(isValidUuid(SB_VENUE_ID)).toBe(true);
    expect(isValidUuid('not-a-uuid')).toBe(false);
    expect(isValidUuid('')).toBe(false);
    expect(isValidUuid(null)).toBe(false);
  });

  it('validates timeframes', () => {
    expect(isValidTimeframe('1h')).toBe(true);
    expect(isValidTimeframe('15m')).toBe(true);
    expect(isValidTimeframe('1d')).toBe(true);
    expect(isValidTimeframe('0h')).toBe(false);
    expect(isValidTimeframe('1y')).toBe(false);
    expect(isValidTimeframe('abc')).toBe(false);
  });

  it('maps strategy status labels and severities', () => {
    expect(strategyStatusLabelKey('DRAFT')).toBe('statusDraft');
    expect(strategyStatusLabelKey('COMPILED')).toBe('statusCompiled');
    expect(strategyStatusLabelKey('DISABLED')).toBe('statusDisabled');
    expect(strategyStatusSeverity('COMPILED')).toBe('success');
    expect(strategyStatusSeverity('DISABLED')).toBe('warning');
    expect(strategyStatusSeverity('DRAFT')).toBe('neutral');
  });

  it('maps strategy mode labels', () => {
    expect(strategyModeLabelKey('PAPER')).toBe('modePaper');
    expect(strategyModeLabelKey('LIVE_MANUAL')).toBe('modeLiveManual');
    expect(strategyModeLabelKey('LIVE_AUTO')).toBe('modeLiveAuto');
  });

  it('maps run and session statuses', () => {
    expect(runStatusLabelKey('PENDING')).toBe('runStatusPending');
    expect(runStatusLabelKey('RUNNING')).toBe('runStatusRunning');
    expect(runStatusLabelKey('COMPLETED')).toBe('runStatusCompleted');
    expect(runStatusLabelKey('FAILED')).toBe('runStatusFailed');
    expect(runStatusSeverity('COMPLETED')).toBe('success');
    expect(runStatusSeverity('FAILED')).toBe('danger');
    expect(sessionStatusLabelKey('STARTING')).toBe('sessionStatusStarting');
    expect(sessionStatusLabelKey('RUNNING')).toBe('sessionStatusRunning');
    expect(sessionStatusLabelKey('STOPPED')).toBe('sessionStatusStopped');
    expect(sessionStatusLabelKey('FAILED')).toBe('sessionStatusFailed');
    expect(sessionStatusSeverity('RUNNING')).toBe('success');
    expect(sessionStatusSeverity('FAILED')).toBe('danger');
  });

  it('maps trade side labels', () => {
    expect(sideLabelKey('buy')).toBe('sideBuy');
    expect(sideLabelKey('SELL')).toBe('sideSell');
    expect(sideLabelKey('limit')).toBeNull();
    expect(sideLabelKey(null)).toBeNull();
  });

  it('formats backtest metrics (fraction inputs)', () => {
    expect(formatTotalReturn(0.124)).toBe('+12.40%');
    expect(formatTotalReturn(-0.05)).toBe('-5.00%');
    expect(formatWinRate(0.625)).toBe('62.50%');
    expect(formatMaxDrawdown(0.043)).toBe('4.30%');
    expect(formatMetricRatio(1.85)).toBe('1.85');
    expect(formatTradeCount(8)).toBe('8');
    expect(formatTotalReturn(Number.NaN)).toBe('—');
    expect(formatWinRate(undefined)).toBe('—');
    expect(formatMetricRatio(null)).toBe('—');
    expect(formatTradeCount(Number.NaN)).toBe('—');
  });

  it('normalizes equity points (sorts, filters invalid)', () => {
    const points = normalizeEquityPoints([
      { ts: '2026-12-02T00:00:00Z', equity: 2 },
      { ts: 'bad', equity: 5 },
      { ts: '2026-12-01T00:00:00Z', equity: 1 },
      { ts: '2026-12-03T00:00:00Z', equity: Number.NaN },
    ]);
    expect(points.map((p) => p.equity)).toEqual([1, 2]);
    expect(normalizeEquityPoints(sampleBacktestEquity)).toHaveLength(5);
    expect(normalizeEquityPoints(undefined)).toEqual([]);
  });

  it('formats chart axis time in UTC', () => {
    expect(formatChartAxisTime('2026-12-01T05:07:00Z')).toBe('12-01 05:07');
    expect(formatChartAxisTime('bad')).toBe('');
  });

  it('converts params to rows and back, reporting errors', () => {
    expect(paramsToRows({ qty: 0.1, fast: 20 })).toEqual([
      { key: 'qty', value: '0.1' },
      { key: 'fast', value: '20' },
    ]);
    expect(paramsToRows(undefined)).toEqual([]);

    const ok = rowsToParams([
      { key: ' qty ', value: ' 0.1 ' },
      { key: '', value: '' },
      { key: 'fast', value: '20' },
    ]);
    expect(ok.errors).toEqual({});
    expect(ok.params).toEqual({ qty: 0.1, fast: 20 });

    const bad = rowsToParams([
      { key: '', value: '1' },
      { key: 'dup', value: '1' },
      { key: 'dup', value: '2' },
      { key: 'nan', value: 'abc' },
    ]);
    expect(bad.errors).toEqual({
      0: 'emptyKey',
      2: 'duplicateKey',
      3: 'invalidNumber',
    });
    expect(bad.params).toEqual({ dup: 1 });
  });

  it('computes the default backtest range in UTC', () => {
    const range = defaultBacktestRange(new Date('2026-12-20T15:30:00Z'));
    expect(range).toEqual({ from: '2026-12-13T00:00', to: '2026-12-20T23:59' });
  });

  it('parses datetime-local values as UTC', () => {
    expect(datetimeLocalToUtcIso('2026-12-01T00:00')).toBe('2026-12-01T00:00:00.000Z');
    expect(datetimeLocalToUtcIso('2026-12-01T00:00:30')).toBe('2026-12-01T00:00:30.000Z');
    expect(datetimeLocalToUtcIso('')).toBeNull();
    expect(datetimeLocalToUtcIso('not-a-date')).toBeNull();
  });

  it('builds a valid backtest request', () => {
    const { request, errors } = buildBacktestRequest(validBacktestForm());
    expect(errors).toEqual({});
    expect(request).toEqual({
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
      symbol: 'BTCUSDT',
      timeframe: '1h',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-08T00:00:00.000Z',
      initial_equity: 10000,
      fee_model: 'venue',
      slippage_model: 'bps',
    });
    expect(request).not.toHaveProperty('slippage_bps');
  });

  it('includes slippage_bps when provided', () => {
    const { request } = buildBacktestRequest(validBacktestForm({ slippage_bps: '2.5' }));
    expect(request?.slippage_bps).toBe(2.5);
  });

  it('reports validation errors for the backtest form', () => {
    const { request, errors } = buildBacktestRequest(
      validBacktestForm({
        venue_id: 'nope',
        instrument_id: '',
        symbol: ' ',
        timeframe: 'bad',
        from: '2026-12-08T00:00',
        to: '2026-12-01T00:00',
        initial_equity: '0',
        fee_model: 'maker',
        slippage_model: 'impact',
        slippage_bps: '-1',
      }),
    );
    expect(request).toBeNull();
    expect(errors).toEqual({
      venue_id: 'validationUuid',
      instrument_id: 'validationRequired',
      symbol: 'validationRequired',
      timeframe: 'validationTimeframe',
      to: 'validationRange',
      initial_equity: 'validationPositive',
      fee_model: 'validationFeeModel',
      slippage_model: 'validationSlippageModel',
      slippage_bps: 'validationNonNegative',
    });
  });

  it('reports invalid dates and required fields', () => {
    const { errors } = buildBacktestRequest(
      validBacktestForm({ from: '', to: 'bad', initial_equity: '' }),
    );
    expect(errors.from).toBe('validationRequired');
    expect(errors.to).toBe('validationRange');
    expect(errors.initial_equity).toBe('validationRequired');
  });

  it('builds a paper session input without a venue account', () => {
    const { input, errors } = buildStartSessionInput({
      mode: 'PAPER',
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
      venue_account_id: '',
    });
    expect(errors).toEqual({});
    expect(input).toEqual({
      mode: 'PAPER',
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
    });
  });

  it('requires a venue account for live sessions', () => {
    const missing = buildStartSessionInput({
      mode: 'LIVE_MANUAL',
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
      venue_account_id: '',
    });
    expect(missing.input).toBeNull();
    expect(missing.errors.venue_account_id).toBe('validationRequired');

    const ok = buildStartSessionInput({
      mode: 'LIVE_AUTO',
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
      venue_account_id: SB_VENUE_ACCOUNT_ID,
    });
    expect(ok.errors).toEqual({});
    expect(ok.input).toEqual({
      mode: 'LIVE_AUTO',
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
      venue_account_id: SB_VENUE_ACCOUNT_ID,
    });
  });

  it('validates session mode and UUID fields', () => {
    const { input, errors } = buildStartSessionInput({
      mode: 'ROBOT',
      venue_id: 'x',
      instrument_id: '',
      venue_account_id: 'y',
    });
    expect(input).toBeNull();
    expect(errors).toEqual({
      mode: 'validationMode',
      venue_id: 'validationUuid',
      instrument_id: 'validationRequired',
      venue_account_id: 'validationUuid',
    });
  });
});
