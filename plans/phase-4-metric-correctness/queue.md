Implement FE for Phase 4 metric correctness per canonical contract:
D:\Code projects\go_be_arbitrage\plans\phase-4-metric-correctness\contract.md (v1.0)
and mirror when available.

Scope:

- Consume pnl_source and roi_source labels.
- Display funding separately.
- Display ROI coverage and window_days.
- Keep unit conversion in one place (scanner percent vs group fraction).
- Profit Factor null handling and no-loss display.
- Use contract windows; no scanner quality defaults (Phase 5).
- No new roadmap features.

Constraints:

- FE repo only.
- Do not edit BE repo or contract.
- Do not commit or push.
- Run pnpm type-check and targeted tests.
- Report impl checkpoint.
