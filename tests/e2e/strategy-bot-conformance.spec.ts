import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DIR = resolve(process.cwd(), 'tests/fixtures/strategy-bot/conformance');
const HOST_SCRIPT = resolve(DIR, 'browser-host.js');

interface ExpectedFixture {
  strategy: string;
  dataset: string;
  params: Record<string, number>;
  intents: unknown[];
}

interface BrowserRunResult {
  intents: unknown[];
  logs: { level: number; message: string }[];
  schemaVersion: number;
  stateSize: number;
  state: number[];
  onInitCode: number;
  barsProcessed: number;
}

const dataset = JSON.parse(readFileSync(resolve(DIR, 'ohlcv_btcusdt_1h.json'), 'utf8')) as {
  symbol: string;
  timeframe: string;
  candles: unknown[];
};

const CASES = [
  { id: 'SBOT-C-01', wasm: 'sma_cross.wasm', expected: 'sma_cross_expected.json' },
  { id: 'SBOT-C-02', wasm: 'rsi_meanrev.wasm', expected: 'rsi_meanrev_expected.json' },
  { id: 'SBOT-C-03', wasm: 'breakout.wasm', expected: 'breakout_expected.json' },
];

test.describe.configure({ timeout: 60_000 });

test.describe('Strategy Bot conformance — real browser WebAssembly', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript({ path: HOST_SCRIPT });
    await page.goto('/en/maintenance');
  });

  for (const testCase of CASES) {
    test(`${testCase.id} ${testCase.wasm} matches the BE expected intent sequence`, async ({
      page,
    }) => {
      const wasmBase64 = readFileSync(resolve(DIR, testCase.wasm)).toString('base64');
      const expected = JSON.parse(
        readFileSync(resolve(DIR, testCase.expected), 'utf8'),
      ) as ExpectedFixture;

      const result = await page.evaluate(
        async ({ wasmBase64: encoded, dataset: input, params }) => {
          const host = (
            globalThis as unknown as {
              __strategyBotWasmHost?: {
                runStrategyWasm: (options: unknown) => Promise<BrowserRunResult>;
              };
            }
          ).__strategyBotWasmHost;
          if (!host) throw new Error('browser wasm host was not injected');
          const binary = atob(encoded);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
          return host.runStrategyWasm({ wasmBytes: bytes, dataset: input, params });
        },
        { wasmBase64, dataset, params: expected.params },
      );

      expect(result.onInitCode).toBe(0);
      expect(result.schemaVersion).toBe(1);
      expect(result.barsProcessed).toBe(dataset.candles.length);
      expect(result.stateSize).toBeGreaterThan(0);
      expect(result.intents).toEqual(expected.intents);
    });
  }
});
