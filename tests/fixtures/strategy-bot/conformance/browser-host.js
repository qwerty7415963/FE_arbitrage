(function () {
  'use strict';

  var CANDLE_SIZE = 48;
  var HOST_ERR_MEMORY = -1;
  var HOST_ERR_ARGS = -2;
  var HOST_ERR_INVALID_INTENT = -3;
  var ALLOWED_INTENT_KEYS = ['type', 'side', 'symbol', 'quantity', 'limit_price', 'client_ref'];

  function parseIntent(payload) {
    var parsed;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    for (var key in parsed) {
      if (
        Object.prototype.hasOwnProperty.call(parsed, key) &&
        ALLOWED_INTENT_KEYS.indexOf(key) < 0
      ) {
        return null;
      }
    }
    if (parsed.type !== 'market' && parsed.type !== 'limit') return null;
    if (parsed.side !== 'buy' && parsed.side !== 'sell') return null;
    if (typeof parsed.symbol !== 'string' || parsed.symbol.length === 0) return null;
    if (typeof parsed.quantity !== 'number' || !isFinite(parsed.quantity) || parsed.quantity <= 0) {
      return null;
    }
    if (
      typeof parsed.limit_price !== 'number' ||
      !isFinite(parsed.limit_price) ||
      parsed.limit_price < 0
    ) {
      return null;
    }
    if (parsed.type === 'limit' && !(parsed.limit_price > 0)) return null;
    if (parsed.client_ref !== undefined && typeof parsed.client_ref !== 'string') return null;
    return parsed;
  }

  function rsiValue(gain, loss) {
    if (loss === 0) return gain === 0 ? 50 : 100;
    return 100 - 100 / (1 + gain / loss);
  }

  function rsiAt(closes, period) {
    if (period <= 0 || closes.length <= period) return 0;
    var avgGain = 0;
    var avgLoss = 0;
    for (var i = 1; i <= period; i += 1) {
      var change = closes[i] - closes[i - 1];
      if (change > 0) avgGain += change;
      else if (change < 0) avgLoss -= change;
    }
    avgGain /= period;
    avgLoss /= period;
    var result = rsiValue(avgGain, avgLoss);
    for (var j = period + 1; j < closes.length; j += 1) {
      var delta = closes[j] - closes[j - 1];
      var gain = delta > 0 ? delta : 0;
      var loss = delta < 0 ? -delta : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      result = rsiValue(avgGain, avgLoss);
    }
    return result;
  }

  async function runStrategyWasm(options) {
    var dataset = options.dataset;
    var params = options.params || {};
    var warmupBars = options.warmupBars || 0;
    var symbol = options.symbol || dataset.symbol;
    var timeframe = options.timeframe || dataset.timeframe;
    var candles = dataset.candles;

    var memory = null;
    var currentTs = 0;
    var currentBarIndex = -1;
    var callMode = 'none';
    var warmup = false;
    var intentSeq = 0;
    var intents = [];
    var logs = [];

    var encoder = new TextEncoder();
    var decoder = new TextDecoder('utf-8', { fatal: true });

    function memorySize() {
      if (!memory) throw new Error('wasm memory not initialized');
      return memory.buffer.byteLength;
    }

    function readBytes(ptr, len) {
      var size = memorySize();
      if (ptr < 0 || len < 0 || ptr + len > size) {
        throw new RangeError('out of bounds memory read');
      }
      return new Uint8Array(memory.buffer, ptr, len);
    }

    function readString(ptr, len) {
      return decoder.decode(readBytes(ptr, len));
    }

    function writeBytes(ptr, bytes) {
      var size = memorySize();
      if (ptr < 0 || ptr + bytes.length > size) {
        throw new RangeError('out of bounds memory write');
      }
      new Uint8Array(memory.buffer, ptr, bytes.length).set(bytes);
    }

    function seriesFor(sym, tf) {
      if (sym !== symbol || tf !== timeframe || currentBarIndex < 0) return [];
      return candles.slice(0, currentBarIndex + 1);
    }

    var env = {
      now_ms: function () {
        return BigInt(currentTs);
      },
      candles_count: function (symPtr, symLen, tfPtr, tfLen) {
        try {
          return seriesFor(readString(symPtr, symLen), readString(tfPtr, tfLen)).length;
        } catch {
          return HOST_ERR_MEMORY;
        }
      },
      get_candles: function (symPtr, symLen, tfPtr, tfLen, from, count, outPtr) {
        try {
          var series = seriesFor(readString(symPtr, symLen), readString(tfPtr, tfLen));
          if (from < 0 || count < 0) return HOST_ERR_ARGS;
          if (count === 0 || from >= series.length) return 0;
          var n = Math.min(count, series.length - from);
          if (outPtr < 0 || outPtr + n * CANDLE_SIZE > memorySize()) return HOST_ERR_MEMORY;
          var view = new DataView(memory.buffer);
          for (var i = 0; i < n; i += 1) {
            var candle = series[from + i];
            var base = outPtr + i * CANDLE_SIZE;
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
      emit_intent: function (ptr, len) {
        if (callMode !== 'bar' || warmup) return 0;
        var payload;
        try {
          payload = readString(ptr, len);
        } catch {
          return HOST_ERR_MEMORY;
        }
        var intent = parseIntent(payload);
        if (!intent) return HOST_ERR_INVALID_INTENT;
        intentSeq += 1;
        intents.push({ bar_index: currentBarIndex, ts: currentTs, intent: intent });
        return intentSeq;
      },
      get_param: function (namePtr, nameLen) {
        try {
          var name = readString(namePtr, nameLen);
          var value = params[name];
          return typeof value === 'number' && isFinite(value) ? value : 0;
        } catch {
          return 0;
        }
      },
      log: function (level, ptr, len) {
        try {
          logs.push({ level: level, message: readString(ptr, len) });
        } catch {
          /* ignore invalid log bytes */
        }
      },
      abort: function (_msgPtr, _filePtr, line, col) {
        throw new Error('strategy aborted at ' + line + ':' + col);
      },
      ind_rsi: function (symPtr, symLen, tfPtr, tfLen, period, index) {
        try {
          var series = seriesFor(readString(symPtr, symLen), readString(tfPtr, tfLen));
          if (period <= 0 || index < 0 || index >= series.length) return 0;
          var closes = [];
          for (var i = 0; i <= index; i += 1) closes.push(series[i].c);
          return rsiAt(closes, period);
        } catch {
          return 0;
        }
      },
    };

    var wasmModule = await WebAssembly.compile(options.wasmBytes);
    var instance = await WebAssembly.instantiate(wasmModule, { env: env });
    var exports = instance.exports;
    memory = exports.memory;
    if (!(memory instanceof WebAssembly.Memory)) {
      throw new Error('strategy module does not export memory');
    }

    var onInit = exports.on_init;
    var onBar = exports.on_bar;
    var getSchemaVersion = exports.get_schema_version;
    var getStateSize = exports.get_state_size;
    var serializeState = exports.serialize_state;
    if (typeof onInit !== 'function') throw new Error('missing export: on_init');
    if (typeof onBar !== 'function') throw new Error('missing export: on_bar');
    if (typeof getSchemaVersion !== 'function')
      throw new Error('missing export: get_schema_version');

    function allocGuest(n) {
      if (n <= 0) return 0;
      if (typeof exports.__new === 'function') {
        var ptr = exports.__new(n, 0);
        if (!Number.isInteger(ptr) || ptr <= 0 || ptr + n > memorySize()) {
          throw new Error('__new returned invalid pointer');
        }
        return ptr;
      }
      var pageSize = 65536;
      var pages = Math.ceil(n / pageSize);
      var previousPages = memory.grow(pages);
      return previousPages * pageSize;
    }

    callMode = 'init';
    var onInitCode = onInit();
    callMode = 'none';
    if (onInitCode !== 0) throw new Error('on_init returned ' + onInitCode);
    var schemaVersion = getSchemaVersion();

    var symbolBytes = encoder.encode(symbol);
    var timeframeBytes = encoder.encode(timeframe);
    var argsPtr = allocGuest(symbolBytes.length + timeframeBytes.length);
    writeBytes(argsPtr, symbolBytes);
    writeBytes(argsPtr + symbolBytes.length, timeframeBytes);
    var tfPtr = argsPtr + symbolBytes.length;

    var barsProcessed = 0;
    for (var i = 0; i < candles.length; i += 1) {
      currentBarIndex = i;
      currentTs = candles[i].ts;
      warmup = i < warmupBars;
      callMode = 'bar';
      var rc;
      try {
        rc = onBar(argsPtr, symbolBytes.length, tfPtr, timeframeBytes.length, BigInt(currentTs));
      } finally {
        callMode = 'none';
      }
      if (rc !== 0) throw new Error('on_bar returned ' + rc + ' at bar ' + i);
      barsProcessed += 1;
    }

    var stateSize = 0;
    var state = [];
    if (typeof getStateSize === 'function' && typeof serializeState === 'function') {
      stateSize = getStateSize();
      if (stateSize < 0) throw new Error('invalid get_state_size');
      if (stateSize > 0) {
        var statePtr = allocGuest(stateSize);
        var written = serializeState(statePtr);
        if (written < 0 || written > stateSize) throw new Error('serialize_state failed');
        state = Array.from(readBytes(statePtr, written));
      }
    }

    return {
      intents: intents,
      logs: logs,
      schemaVersion: schemaVersion,
      stateSize: stateSize,
      state: state,
      onInitCode: onInitCode,
      barsProcessed: barsProcessed,
    };
  }

  globalThis.__strategyBotWasmHost = { runStrategyWasm: runStrategyWasm };
})();
