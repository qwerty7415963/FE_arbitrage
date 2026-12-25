import type {
  BacktestEquityPoint,
  BacktestRequest,
  BacktestRunStatus,
  SessionStatus,
  StartSessionInput,
  StrategyMode,
  StrategyStatus,
} from '@/types/strategy-bot';
import { STRATEGY_MODES } from '@/types/strategy-bot';
import { formatDecimal, formatInteger, formatPercent, formatSignedPct } from '@/lib/trader-format';

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const TIMEFRAME_PATTERN = /^([1-9]\d{0,5})(s|m|h|d|w)$/;

export function isValidUuid(value: string | null | undefined): boolean {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}

export function isValidTimeframe(value: string): boolean {
  const match = TIMEFRAME_PATTERN.exec(value.trim());
  if (!match) return false;
  return Number(match[1]) <= 100000;
}

export type Severity = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export function strategyStatusLabelKey(status: StrategyStatus | string): string {
  switch (status) {
    case 'COMPILED':
      return 'statusCompiled';
    case 'DISABLED':
      return 'statusDisabled';
    default:
      return 'statusDraft';
  }
}

export function strategyStatusSeverity(status: StrategyStatus | string): Severity {
  switch (status) {
    case 'COMPILED':
      return 'success';
    case 'DISABLED':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function strategyModeLabelKey(mode: StrategyMode | string): string {
  switch (mode) {
    case 'LIVE_MANUAL':
      return 'modeLiveManual';
    case 'LIVE_AUTO':
      return 'modeLiveAuto';
    default:
      return 'modePaper';
  }
}

export function runStatusLabelKey(status: BacktestRunStatus | string): string {
  switch (status) {
    case 'RUNNING':
      return 'runStatusRunning';
    case 'COMPLETED':
      return 'runStatusCompleted';
    case 'FAILED':
      return 'runStatusFailed';
    default:
      return 'runStatusPending';
  }
}

export function runStatusSeverity(status: BacktestRunStatus | string): Severity {
  switch (status) {
    case 'COMPLETED':
      return 'success';
    case 'FAILED':
      return 'danger';
    case 'RUNNING':
      return 'info';
    default:
      return 'neutral';
  }
}

export function sessionStatusLabelKey(status: SessionStatus | string): string {
  switch (status) {
    case 'RUNNING':
      return 'sessionStatusRunning';
    case 'STOPPED':
      return 'sessionStatusStopped';
    case 'FAILED':
      return 'sessionStatusFailed';
    default:
      return 'sessionStatusStarting';
  }
}

export function sessionStatusSeverity(status: SessionStatus | string): Severity {
  switch (status) {
    case 'RUNNING':
      return 'success';
    case 'STOPPED':
      return 'neutral';
    case 'FAILED':
      return 'danger';
    default:
      return 'info';
  }
}

export function sideLabelKey(side: string | null | undefined): 'sideBuy' | 'sideSell' | null {
  const normalized = (side ?? '').trim().toLowerCase();
  if (normalized === 'buy') return 'sideBuy';
  if (normalized === 'sell') return 'sideSell';
  return null;
}

export function formatPercentFraction(
  fraction: number | null | undefined,
  options: { signed?: boolean; digits?: number } = {},
): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) return '—';
  const digits = options.digits ?? 2;
  const percent = fraction * 100;
  if (options.signed) return formatSignedPct(percent, digits);
  return formatPercent(percent, digits) ?? '—';
}

export function formatTotalReturn(value: number | null | undefined): string {
  return formatPercentFraction(value, { signed: true });
}

export function formatWinRate(value: number | null | undefined): string {
  return formatPercentFraction(value);
}

export function formatMaxDrawdown(value: number | null | undefined): string {
  return formatPercentFraction(value);
}

export function formatMetricRatio(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return formatDecimal(value, 2) ?? '—';
}

export function formatTradeCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return formatInteger(value) ?? '—';
}

export interface NormalizedEquityPoint {
  ts: string;
  time: number;
  equity: number;
}

export function normalizeEquityPoints(
  points: BacktestEquityPoint[] | null | undefined,
): NormalizedEquityPoint[] {
  return (points ?? [])
    .map((point) => ({
      ts: point.ts,
      time: Date.parse(point.ts),
      equity: point.equity,
    }))
    .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.equity))
    .sort((a, b) => a.time - b.time);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatChartAxisTime(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const date = new Date(time);
  return `${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())} ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
}

export interface ParamRow {
  key: string;
  value: string;
}

export type ParamRowError = 'emptyKey' | 'duplicateKey' | 'invalidNumber';

export function paramsToRows(params: Record<string, number> | null | undefined): ParamRow[] {
  return Object.entries(params ?? {}).map(([key, value]) => ({
    key,
    value: String(value),
  }));
}

export function rowsToParams(rows: ParamRow[]): {
  params: Record<string, number>;
  errors: Record<number, ParamRowError>;
} {
  const params: Record<string, number> = {};
  const errors: Record<number, ParamRowError> = {};
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const key = row.key.trim();
    const rawValue = row.value.trim();
    if (!key && !rawValue) return;
    if (!key) {
      errors[index] = 'emptyKey';
      return;
    }
    if (seen.has(key)) {
      errors[index] = 'duplicateKey';
      return;
    }
    const parsed = Number(rawValue);
    if (!rawValue || !Number.isFinite(parsed)) {
      errors[index] = 'invalidNumber';
      return;
    }
    seen.add(key);
    params[key] = parsed;
  });

  return { params, errors };
}

export interface BacktestFormValues {
  venue_id: string;
  instrument_id: string;
  symbol: string;
  timeframe: string;
  from: string;
  to: string;
  initial_equity: string;
  fee_model: string;
  slippage_model: string;
  slippage_bps: string;
}

export type BacktestField = keyof BacktestFormValues;

export type FieldErrorKey =
  | 'validationRequired'
  | 'validationUuid'
  | 'validationPositive'
  | 'validationNonNegative'
  | 'validationTimeframe'
  | 'validationRange'
  | 'validationFeeModel'
  | 'validationSlippageModel'
  | 'validationMode';

export type FormErrors<F extends string> = Partial<Record<F, FieldErrorKey>>;

export function toUtcInputValue(date: Date): string {
  return date.toISOString().slice(0, 16);
}

export function defaultBacktestRange(now: Date = new Date()): { from: string; to: string } {
  const dayMs = 24 * 60 * 60 * 1000;
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const from = new Date(todayStart - 7 * dayMs);
  const to = new Date(todayStart + dayMs - 60 * 1000);
  return { from: toUtcInputValue(from), to: toUtcInputValue(to) };
}

export function datetimeLocalToUtcIso(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalized = hasZone ? trimmed : `${trimmed}${trimmed.length === 16 ? ':00' : ''}Z`;
  const parsed = Date.parse(normalized);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

export function buildBacktestRequest(values: BacktestFormValues): {
  request: BacktestRequest | null;
  errors: FormErrors<BacktestField>;
} {
  const errors: FormErrors<BacktestField> = {};
  const venueId = values.venue_id.trim();
  const instrumentId = values.instrument_id.trim();
  const symbol = values.symbol.trim();
  const timeframe = values.timeframe.trim();
  const feeModel = values.fee_model.trim() || 'venue';
  const slippageModel = values.slippage_model.trim() || 'bps';

  if (!venueId) errors.venue_id = 'validationRequired';
  else if (!isValidUuid(venueId)) errors.venue_id = 'validationUuid';

  if (!instrumentId) errors.instrument_id = 'validationRequired';
  else if (!isValidUuid(instrumentId)) errors.instrument_id = 'validationUuid';

  if (!symbol) errors.symbol = 'validationRequired';

  if (!timeframe) errors.timeframe = 'validationRequired';
  else if (!isValidTimeframe(timeframe)) errors.timeframe = 'validationTimeframe';

  const fromIso = datetimeLocalToUtcIso(values.from);
  const toIso = datetimeLocalToUtcIso(values.to);
  if (!values.from.trim()) errors.from = 'validationRequired';
  else if (!fromIso) errors.from = 'validationRange';
  if (!values.to.trim()) errors.to = 'validationRequired';
  else if (!toIso) errors.to = 'validationRange';
  if (fromIso && toIso && Date.parse(toIso) <= Date.parse(fromIso)) {
    errors.to = 'validationRange';
  }

  const initialEquity = Number(values.initial_equity.trim());
  if (!values.initial_equity.trim()) errors.initial_equity = 'validationRequired';
  else if (!Number.isFinite(initialEquity) || initialEquity <= 0) {
    errors.initial_equity = 'validationPositive';
  }

  if (feeModel !== 'venue') errors.fee_model = 'validationFeeModel';
  if (slippageModel !== 'bps') errors.slippage_model = 'validationSlippageModel';

  let slippageBps: number | undefined;
  if (values.slippage_bps.trim()) {
    const parsed = Number(values.slippage_bps.trim());
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors.slippage_bps = 'validationNonNegative';
    } else {
      slippageBps = parsed;
    }
  }

  if (Object.keys(errors).length > 0 || !fromIso || !toIso) {
    return { request: null, errors };
  }

  const request: BacktestRequest = {
    venue_id: venueId,
    instrument_id: instrumentId,
    symbol,
    timeframe,
    from: fromIso,
    to: toIso,
    initial_equity: initialEquity,
    fee_model: 'venue',
    slippage_model: 'bps',
  };
  if (slippageBps !== undefined) request.slippage_bps = slippageBps;

  return { request, errors };
}

export interface StartSessionFormValues {
  mode: string;
  venue_id: string;
  instrument_id: string;
  venue_account_id: string;
}

export type StartSessionField = keyof StartSessionFormValues;

export function buildStartSessionInput(values: StartSessionFormValues): {
  input: StartSessionInput | null;
  errors: FormErrors<StartSessionField>;
} {
  const errors: FormErrors<StartSessionField> = {};
  const mode = values.mode.trim().toUpperCase();
  const venueId = values.venue_id.trim();
  const instrumentId = values.instrument_id.trim();
  const venueAccountId = values.venue_account_id.trim();

  if (!(STRATEGY_MODES as string[]).includes(mode)) {
    errors.mode = 'validationMode';
  }
  if (!venueId) errors.venue_id = 'validationRequired';
  else if (!isValidUuid(venueId)) errors.venue_id = 'validationUuid';
  if (!instrumentId) errors.instrument_id = 'validationRequired';
  else if (!isValidUuid(instrumentId)) errors.instrument_id = 'validationUuid';

  const isLive = mode !== 'PAPER';
  if (isLive && !venueAccountId) {
    errors.venue_account_id = 'validationRequired';
  } else if (venueAccountId && !isValidUuid(venueAccountId)) {
    errors.venue_account_id = 'validationUuid';
  }

  if (Object.keys(errors).length > 0) {
    return { input: null, errors };
  }

  const input: StartSessionInput = {
    mode: mode as StrategyMode,
    venue_id: venueId,
    instrument_id: instrumentId,
  };
  if (venueAccountId) input.venue_account_id = venueAccountId;

  return { input, errors };
}

export const DEFAULT_STRATEGY_SOURCE = `let barCount: i32 = 0;

export function on_init(): i32 {
  return 0;
}

export function on_bar(symPtr: usize, symLen: i32, tfPtr: usize, tfLen: i32, tsMs: i64): i32 {
  barCount++;
  return 0;
}

export function on_tick(eventPtr: usize, eventLen: i32): i32 {
  return 0;
}

export function on_order_update(ptr: usize, len: i32): i32 {
  return 0;
}

export function on_intent_result(ptr: usize, len: i32): i32 {
  return 0;
}

export function get_state_size(): i32 {
  return 4;
}

export function serialize_state(outPtr: usize): i32 {
  store<i32>(outPtr, barCount);
  return 4;
}

export function restore_state(ptr: usize, len: i32): i32 {
  if (len != 4) return -1;
  barCount = load<i32>(ptr);
  return 0;
}

export function get_schema_version(): i32 {
  return 1;
}
`;
