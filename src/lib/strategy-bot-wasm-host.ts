export interface WasmCandle {
  ts: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface WasmDataset {
  symbol: string;
  timeframe: string;
  candles: WasmCandle[];
}

export interface HostLogEntry {
  level: number;
  message: string;
}

export interface HostIntentRecord {
  bar_index: number;
  ts: number;
  intent: Record<string, unknown>;
}

export interface StrategyRunResult {
  intents: HostIntentRecord[];
  logs: HostLogEntry[];
  schemaVersion: number;
  stateSize: number;
  state: number[];
  onInitCode: number;
  barsProcessed: number;
}

export interface RunStrategyOptions {
  wasmBytes: Uint8Array | ArrayBuffer;
  dataset: WasmDataset;
  params?: Record<string, number>;
  warmupBars?: number;
  symbol?: string;
  timeframe?: string;
}

const CANDLE_SIZE = 48;
const HOST_ERR_MEMORY = -1;
const HOST_ERR_ARGS = -2;
const HOST_ERR_INVALID_INTENT = -3;
const ALLOWED_INTENT_KEYS = new Set([
  'type',
  'side',
  'symbol',
  'quantity',
  'limit_price',
  'client_ref',
]);

function parseIntent(payload: string): Record<string, unknown> | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const intent = parsed as Record<string, unknown>;
  for (const key of Object.keys(intent)) {
    if (!ALLOWED_INTENT_KEYS.has(key)) return null;
  }
  if (intent.type !== 'market' && intent.type !== 'limit') return null;
  if (intent.side !== 'buy' && intent.side !== 'sell') return null;
  if (typeof intent.symbol !== 'string' || intent.symbol.length === 0) return null;
  if (
    typeof intent.quantity !== 'number' ||
    !Number.isFinite(intent.quantity) ||
    intent.quantity <= 0
  ) {
    return null;
  }
  if (
    typeof intent.limit_price !== 'number' ||
    !Number.isFinite(intent.limit_price) ||
    intent.limit_price < 0
  ) {
    return null;
  }
  if (intent.type === 'limit' && !(intent.limit_price > 0)) return null;
  if (intent.client_ref !== undefined && typeof intent.client_ref !== 'string') return null;
  return intent;
}

function rsiValue(gain: number, loss: number): number {
  if (loss === 0) return gain === 0 ? 50 : 100;
  return 100 - 100 / (1 + gain / loss);
}

export function rsiAt(closes: number[], period: number): number {
  if (period <= 0 || closes.length <= period) return 0;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i += 1) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) avgGain += change;
    else if (change < 0) avgLoss -= change;
  }
  avgGain /= period;
  avgLoss /= period;
  let result = rsiValue(avgGain, avgLoss);
  for (let i = period + 1; i < closes.length; i += 1) {
    const change = closes[i] - closes[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result = rsiValue(avgGain, avgLoss);
  }
  return result;
}

export async function runStrategyWasm(options: RunStrategyOptions): Promise<StrategyRunResult> {
  const { dataset } = options;
  const wasmBytes: Uint8Array<ArrayBuffer> =
    options.wasmBytes instanceof ArrayBuffer
      ? new Uint8Array(options.wasmBytes)
      : (() => {
          const copy = new Uint8Array(options.wasmBytes.byteLength);
          copy.set(options.wasmBytes);
          return copy;
        })();
  const params = options.params ?? {};
  const warmupBars = options.warmupBars ?? 0;
  const symbol = options.symbol ?? dataset.symbol;
  const timeframe = options.timeframe ?? dataset.timeframe;
  const candles = dataset.candles;

  let memory: WebAssembly.Memory | null = null;
  let instance: WebAssembly.Instance | null = null;
  let currentTs = 0;
  let currentBarIndex = -1;
  let callMode: 'none' | 'init' | 'bar' = 'none';
  let warmup = false;
  let intentSeq = 0;
  const intents: HostIntentRecord[] = [];
  const logs: HostLogEntry[] = [];

  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });

  function memorySize(): number {
    if (!memory) throw new Error('wasm memory not initialized');
    return memory.buffer.byteLength;
  }

  function readBytes(ptr: number, len: number): Uint8Array {
    const size = memorySize();
    if (ptr < 0 || len < 0 || ptr + len > size) {
      throw new RangeError(`out of bounds memory read: ${ptr}+${len} > ${size}`);
    }
    return new Uint8Array(memory!.buffer, ptr, len);
  }

  function readString(ptr: number, len: number): string {
    return decoder.decode(readBytes(ptr, len));
  }

  function writeBytes(ptr: number, bytes: Uint8Array): void {
    const size = memorySize();
    if (ptr < 0 || ptr + bytes.length > size) {
      throw new RangeError(`out of bounds memory write: ${ptr}+${bytes.length} > ${size}`);
    }
    new Uint8Array(memory!.buffer, ptr, bytes.length).set(bytes);
  }

  function seriesFor(sym: string, tf: string): WasmCandle[] {
    if (sym !== symbol || tf !== timeframe || currentBarIndex < 0) return [];
    return candles.slice(0, currentBarIndex + 1);
  }

  const env = {
    now_ms: (): bigint => BigInt(currentTs),
    candles_count: (symPtr: number, symLen: number, tfPtr: number, tfLen: number): number => {
      try {
        const sym = readString(symPtr, symLen);
        const tf = readString(tfPtr, tfLen);
        return seriesFor(sym, tf).length;
      } catch {
        return HOST_ERR_MEMORY;
      }
    },
    get_candles: (
      symPtr: number,
      symLen: number,
      tfPtr: number,
      tfLen: number,
      from: number,
      count: number,
      outPtr: number,
    ): number => {
      try {
        const sym = readString(symPtr, symLen);
        const tf = readString(tfPtr, tfLen);
        if (from < 0 || count < 0) return HOST_ERR_ARGS;
        const series = seriesFor(sym, tf);
        if (count === 0 || from >= series.length) return 0;
        const n = Math.min(count, series.length - from);
        const need = n * CANDLE_SIZE;
        if (outPtr < 0 || outPtr + need > memorySize()) return HOST_ERR_MEMORY;
        const view = new DataView(memory!.buffer);
        for (let i = 0; i < n; i += 1) {
          const candle = series[from + i];
          const base = outPtr + i * CANDLE_SIZE;
          view.setFloat64(base, candle.o, true);
          view.setFloat64(base + 8, candle.h, true);
          view.setFloat64(base + 16, candle.l, true);
          view.setFloat64(base + 24, candle.c, true);
          view.setFloat64(base + 32, candle.v, true);
          view.setBigInt64(base + 40, BigInt(candle.ts), true);
        }
        return n;
      } catch {
        return HOST_ERR_ARGS;
      }
    },
    emit_intent: (ptr: number, len: number): number => {
      if (callMode !== 'bar' || warmup) return 0;
      let payload: string;
      try {
        payload = readString(ptr, len);
      } catch {
        return HOST_ERR_MEMORY;
      }
      const intent = parseIntent(payload);
      if (!intent) return HOST_ERR_INVALID_INTENT;
      intentSeq += 1;
      intents.push({ bar_index: currentBarIndex, ts: currentTs, intent });
      return intentSeq;
    },
    get_param: (namePtr: number, nameLen: number): number => {
      try {
        const name = readString(namePtr, nameLen);
        const value = params[name];
        return typeof value === 'number' && Number.isFinite(value) ? value : 0;
      } catch {
        return 0;
      }
    },
    log: (level: number, ptr: number, len: number): void => {
      try {
        logs.push({ level, message: readString(ptr, len) });
      } catch {
        // invalid log bytes are ignored
      }
    },
    abort: (_msgPtr: number, _filePtr: number, line: number, col: number): void => {
      throw new Error(`strategy aborted at ${line}:${col}`);
    },
    ind_rsi: (
      symPtr: number,
      symLen: number,
      tfPtr: number,
      tfLen: number,
      period: number,
      index: number,
    ): number => {
      try {
        const sym = readString(symPtr, symLen);
        const tf = readString(tfPtr, tfLen);
        const series = seriesFor(sym, tf);
        if (period <= 0 || index < 0 || index >= series.length) return 0;
        const closes = series.slice(0, index + 1).map((candle) => candle.c);
        return rsiAt(closes, period);
      } catch {
        return 0;
      }
    },
  };

  const wasmModule = await WebAssembly.compile(wasmBytes);
  instance = await WebAssembly.instantiate(wasmModule, { env });
  const exports = instance.exports as Record<string, unknown>;
  memory = exports.memory as WebAssembly.Memory;
  if (!(memory instanceof WebAssembly.Memory)) {
    throw new Error('strategy module does not export memory');
  }

  const onInit = exports.on_init as (() => number) | undefined;
  const onBar = exports.on_bar as
    | ((symPtr: number, symLen: number, tfPtr: number, tfLen: number, tsMs: bigint) => number)
    | undefined;
  const getSchemaVersion = exports.get_schema_version as (() => number) | undefined;
  const getStateSize = exports.get_state_size as (() => number) | undefined;
  const serializeState = exports.serialize_state as ((outPtr: number) => number) | undefined;

  if (typeof onInit !== 'function') throw new Error('missing export: on_init');
  if (typeof onBar !== 'function') throw new Error('missing export: on_bar');
  if (typeof getSchemaVersion !== 'function') throw new Error('missing export: get_schema_version');

  function allocGuest(n: number): number {
    if (n <= 0) return 0;
    const allocFn = exports.__new as ((size: number, id: number) => number) | undefined;
    if (typeof allocFn === 'function') {
      const ptr = allocFn(n, 0);
      if (!Number.isInteger(ptr) || ptr <= 0 || ptr + n > memorySize()) {
        throw new Error(`__new returned invalid pointer ${ptr} for ${n} bytes`);
      }
      return ptr;
    }
    const pageSize = 65536;
    const pages = Math.ceil(n / pageSize);
    const previousPages = memory!.grow(pages);
    return previousPages * pageSize;
  }

  callMode = 'init';
  const onInitCode = onInit();
  callMode = 'none';
  if (onInitCode !== 0) throw new Error(`on_init returned ${onInitCode}`);
  const schemaVersion = getSchemaVersion();

  const symbolBytes = encoder.encode(symbol);
  const timeframeBytes = encoder.encode(timeframe);
  const argsPtr = allocGuest(symbolBytes.length + timeframeBytes.length);
  writeBytes(argsPtr, symbolBytes);
  writeBytes(argsPtr + symbolBytes.length, timeframeBytes);
  const symPtr = argsPtr;
  const tfPtr = argsPtr + symbolBytes.length;

  let barsProcessed = 0;
  for (let i = 0; i < candles.length; i += 1) {
    currentBarIndex = i;
    currentTs = candles[i].ts;
    warmup = i < warmupBars;
    callMode = 'bar';
    let rc: number;
    try {
      rc = onBar(symPtr, symbolBytes.length, tfPtr, timeframeBytes.length, BigInt(currentTs));
    } finally {
      callMode = 'none';
    }
    if (rc !== 0) throw new Error(`on_bar returned ${rc} at bar ${i}`);
    barsProcessed += 1;
  }

  let stateSize = 0;
  let state: number[] = [];
  if (typeof getStateSize === 'function' && typeof serializeState === 'function') {
    stateSize = getStateSize();
    if (stateSize < 0) throw new Error(`invalid get_state_size: ${stateSize}`);
    if (stateSize > 0) {
      const statePtr = allocGuest(stateSize);
      const written = serializeState(statePtr);
      if (written < 0 || written > stateSize) {
        throw new Error(`serialize_state returned ${written} (size ${stateSize})`);
      }
      state = Array.from(readBytes(statePtr, written));
    }
  }

  return {
    intents,
    logs,
    schemaVersion,
    stateSize,
    state,
    onInitCode,
    barsProcessed,
  };
}
