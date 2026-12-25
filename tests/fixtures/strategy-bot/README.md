# Strategy Bot conformance fixtures

Read-only copies from the canonical BE repo (`go_be_arbitrage`), branch `feat/strategy-bot-be`,
commit `7de21507561561684ff6c770638316ad515e3b37`, directory
`internal/strategybot/testdata/` (copied 2026-12-20 for FE Batch 7 / P4b).

| File                        | Bytes | SHA-256                                                            |
| --------------------------- | ----- | ------------------------------------------------------------------ |
| `sma_cross.asc`             | 7170  | `b3a4a9ea490bcd31eb76832724fe952297b3132bcb336a4c1b9ed494c4858a99` |
| `sma_cross.wasm`            | 2971  | `6e64f511b94aaef40684b92b585fa06a68cefe72b112f04fefba4bd5ead754c9` |
| `sma_cross_expected.json`   | 2135  | `fa17f008b86b16754661dac6f962011d0ee96263b0feed342c30dda08e60d930` |
| `rsi_meanrev.asc`           | 3345  | `749409e4b28d0a7c697baec532eb9b24b8092651aa55d133f9701db1f2bea679` |
| `rsi_meanrev.wasm`          | 1930  | `021b04b6b6fe83cbcdfcca62c28657661eb840e81e69b61581ecd9bbe56c2df8` |
| `rsi_meanrev_expected.json` | 2860  | `d3e4ff2524c01b72260e4228a1ccd929fd5c63b2ed32c005657cc480270a4c78` |
| `breakout.asc`              | 3842  | `266428d91057b33f2bd506535a77e062b2110d9eff2cc55fb5fe8d5b98d99f03` |
| `breakout.wasm`             | 1998  | `3d0d38ad9fc2b16df8963355577a039887911b51b6b4a44cd81fa8da92e761e9` |
| `breakout_expected.json`    | 3104  | `563f990a8b5a6ed61c87929829998b14436709e24f88f5bcce81ea8257202ff8` |
| `ohlcv_btcusdt_1h.json`     | 24656 | `dbb332a10283840f7ae273ddc9ab918bba157be8cab8d2de0f74b4693002e2ee` |

## Files

- `*.asc` — reference AssemblyScript sources (contract v1.3 §8.6: `sma_cross`, `rsi_meanrev`, `breakout`).
- `*.wasm` — prebuilt wasm compiled with `assemblyscript@0.28.21` (`--optimize --noAssert --runtime stub --exportRuntime --noColors`).
- `*_expected.json` — expected intent sequence from the BE reference mirror (`{ bar_index, ts, intent }`).
- `ohlcv_btcusdt_1h.json` — synthetic 180-bar BTCUSDT 1h dataset used for all three strategies.
- `browser-host.js` — classic-script mirror of `src/lib/strategy-bot-wasm-host.ts` that attaches
  `globalThis.__strategyBotWasmHost` for Playwright `page.addInitScript` / `page.evaluate` browser checks
  (a classic script is required for init-script injection; both hosts are checked against the same
  expected JSON fixtures).

## Host surface

Implements the frozen ABI (`internal/strategybot/abi/ABI.md`, contract §2):

- `env` imports: `now_ms`, `candles_count`, `get_candles`, `emit_intent`, `log`, `get_param`, `abort`, plus P2 `ind_rsi` (used by `rsi_meanrev.wasm`).
- Guest exports used: `on_init`, `on_bar`, `get_state_size`, `serialize_state`, `get_schema_version`, `__new`, `memory`.
- Candle layout: 48-byte packed little-endian (`o,h,l,c,v` f64 at 0/8/16/24/32, `ts` i64 at 40).
- Visible OHLCV series at bar `i` is bars `0..i` (no lookahead); `now_ms()` returns the current bar timestamp.
- `emit_intent` is only honored inside `on_bar` (returns `0` in `on_init` or during warmup) and assigns monotonic intent ids starting at 1.
- Intent JSON is validated per `abi.ParseIntent` (allowed keys, `type`, `side`, `symbol`, `quantity > 0`, `limit_price >= 0`, limit requires `limit_price > 0`).

## Tests

- Node (vitest): `pnpm vitest run tests/unit/conformance/strategy-bot.conformance.test.ts` — SBOT-C-01..C-03.
- Real browser (Playwright, Chromium `WebAssembly.compile/instantiate`):
  `PW_PORT=3000 pnpm exec playwright test tests/e2e/strategy-bot-conformance.spec.ts` — SBOT-C-01..C-03.
  (`:3001` webServer is blocked when a `next dev` already holds `.next/dev/lock`; `PW_PORT=3000` reuses the running dev server.)

## Scope notes

- Browser `asc` compile ("Check" button) is NOT implemented in Batch 7: it needs the `assemblyscript`
  browser bundle + worker plumbing and a prod build check. Reported as an open item (contract §7.1).
- Browser wasm execution requires CSP `script-src 'wasm-unsafe-eval'` (added to `src/proxy.ts`).
