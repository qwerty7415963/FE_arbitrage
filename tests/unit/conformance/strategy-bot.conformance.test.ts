import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  runStrategyWasm,
  type HostIntentRecord,
  type WasmDataset,
} from '@/lib/strategy-bot-wasm-host';

interface ExpectedFixture {
  strategy: string;
  dataset: string;
  params: Record<string, number>;
  compiler_version: string;
  intents: HostIntentRecord[];
}

const DIR = resolve(process.cwd(), 'tests/fixtures/strategy-bot/conformance');

function readFixture<T>(name: string): T {
  return JSON.parse(readFileSync(resolve(DIR, name), 'utf8')) as T;
}

function readWasm(name: string): Uint8Array<ArrayBuffer> {
  const buffer = readFileSync(resolve(DIR, name));
  const copy = new Uint8Array(buffer.byteLength);
  copy.set(buffer);
  return copy;
}

const dataset = readFixture<WasmDataset>('ohlcv_btcusdt_1h.json');

const CASES = [
  { id: 'SBOT-C-01', wasm: 'sma_cross.wasm', expected: 'sma_cross_expected.json' },
  { id: 'SBOT-C-02', wasm: 'rsi_meanrev.wasm', expected: 'rsi_meanrev_expected.json' },
  { id: 'SBOT-C-03', wasm: 'breakout.wasm', expected: 'breakout_expected.json' },
];

describe('Strategy Bot conformance — BE reference fixtures (Node WebAssembly)', () => {
  for (const testCase of CASES) {
    it(`${testCase.id} ${testCase.wasm} reproduces the BE expected intent sequence`, async () => {
      const expected = readFixture<ExpectedFixture>(testCase.expected);
      expect(expected.intents.length).toBeGreaterThan(0);

      const result = await runStrategyWasm({
        wasmBytes: readWasm(testCase.wasm),
        dataset,
        params: expected.params,
      });

      expect(result.onInitCode).toBe(0);
      expect(result.schemaVersion).toBe(1);
      expect(result.barsProcessed).toBe(dataset.candles.length);
      expect(result.intents).toEqual(expected.intents);
      expect(result.intents.map((entry) => entry.bar_index)).toEqual(
        expected.intents.map((entry) => entry.bar_index),
      );
      expect(result.stateSize).toBeGreaterThan(0);
      expect(result.state).toHaveLength(result.stateSize);

      const secondRun = await runStrategyWasm({
        wasmBytes: readWasm(testCase.wasm),
        dataset,
        params: expected.params,
      });
      expect(secondRun.intents).toEqual(result.intents);
      expect(secondRun.state).toEqual(result.state);
    });
  }

  it('drops all intents during the warmup window', async () => {
    const expected = readFixture<ExpectedFixture>('sma_cross_expected.json');
    const result = await runStrategyWasm({
      wasmBytes: readWasm('sma_cross.wasm'),
      dataset,
      params: expected.params,
      warmupBars: dataset.candles.length,
    });
    expect(result.intents).toEqual([]);
  });

  it('ships the reference sources and wasm modules with the frozen ABI exports', () => {
    const requiredExports = [
      'on_init',
      'on_bar',
      'get_state_size',
      'serialize_state',
      'restore_state',
      'get_schema_version',
      '__new',
    ];
    for (const testCase of CASES) {
      const source = readFileSync(resolve(DIR, testCase.wasm.replace('.wasm', '.asc')), 'utf8');
      expect(source).toContain('export function on_init');
      const wasmModule = new WebAssembly.Module(readWasm(testCase.wasm));
      const exportNames = WebAssembly.Module.exports(wasmModule).map((entry) => entry.name);
      for (const name of requiredExports) {
        expect(exportNames).toContain(name);
      }
      const imports = WebAssembly.Module.imports(wasmModule);
      expect(imports.length).toBeGreaterThan(0);
      expect(imports.every((entry) => entry.module === 'env')).toBe(true);
    }
  });
});
