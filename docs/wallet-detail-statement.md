# Wallet detail — Layout C: Account statement

Approved design for the wallet detail page (`/traders/[address]`). The page reads
as one account statement instead of a stack of metric cards: identity, one hero
spot total, a balance row and a period performance strip. Every derived
number is computed on the client from the live snapshot payloads; no new API
fields, no invented deltas or sparklines.

## Wireframe

### Desktop (>= 1024px)

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ (A) Smart Money                         SPOT TOTAL                          │
│     0xaaaa…aaaa [copy]  [hyperliquid]        $12.35K                        │
│     [trophy]                      [⋯]        uPnL +$1,300                   │
│     Ready · Last updated 2m ago · Metrics as of 1m ago · Partial data       │
│     ▸ Details                                Available margin $11.55K       │
│ ─────────────────────────────────────────────────────────────────────────── │
│ Total notional │ Margin used │ Margin usage ▓▓░░ 6.5% │ Account leverage   │
│ $5.00K         │ $800.00     │                        │ 0.41×              │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│ [1D] [7D] [30D] [ALL]                                                       │
│ ROI +25.00%  Win Rate 70.00%  Volume …                                      │
│ Trades 50  Profit Factor 2.10  Max DD —                                     │
│ ─────────────────────────────────────────────────────────────────────────── │
│ [ Positions (2) | Balances | … ]                                            │
│ …table…                                                                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Mobile (< 1024px)

```text
┌───────────────────────────────┐
│ (A) Smart Money       [⋯]     │
│ 0xaaaa…aaaa [copy]           │
│ [hyperliquid] [trophy]       │
│ Ready · Last updated 2m ago  │
│ SPOT TOTAL                   │
│ $12.35K                      │
│ Spot available $11.55K       │
│ uPnL +$1,300                 │
│ Available margin $11.55K     │
│ ▾ Details                    │
│ First seen │ Last seen       │
│ First trade│ Source          │
│ ───────────────────────────── │
│ Total notional │ Margin used │
│ Margin usage   │ Leverage     │
└───────────────────────────────┘
[1D] [7D] [30D] [ALL]  ← wraps
ROI +25.00%  Win Rate 70.00% …
─────────────────────────────
tabs (Positions + count badge) + positions table
```

## Tokens

- Panel: existing shadcn surfaces — `bg-card rounded-xl border p-4`, no inner
  cards and no shadows inside the statement.
- Numbers: `tabular-nums`; the hero value is `text-4xl font-semibold
tracking-tight`.
- Labels: sentence case, `text-xs text-muted-foreground` (11–12px); performance
  strip labels are `text-[11px]`, values `text-sm font-semibold`.
- Semantic tone: positive `text-primary`, negative `text-destructive` (same
  convention as the positions and activity tables).
- No gradients, no new colors except `amber-500` for the > 70% margin-usage bar.
- Bar: 96px (`w-24`) `bg-muted` track, `bg-primary` fill, rounded-full, clamped
  to 0–100.

## Derived formulas

Inputs come from `BalancesSnapshot.spot`, `PositionSnapshot.summary` and
`OpenPosition[]`. The header never reads `balances.perp`.

| Value            | Formula                                         | Null guard                                                       |
| ---------------- | ----------------------------------------------- | ---------------------------------------------------------------- |
| Spot total       | `balances.spot.total_usd`                       | spot null → `—`                                                  |
| Spot available   | `balances.spot.available_usd`                   | spot null → `—`                                                  |
| uPnL             | `Σ position.unrealized_pnl` over non-null rows  | no non-null rows → `—`                                           |
| Available margin | `balances.spot.available_usd` (no fallback)     | spot null → `—`                                                  |
| Margin usage     | `total_margin_used / ratio_account_value × 100` | either null or `ratio_account_value ≤ 0` → `—`                   |
| Account leverage | `total_ntl_pos / ratio_account_value`           | either null or `ratio_account_value ≤ 0` → `—`; 2 decimals + `×` |

`ratio_account_value = summary.account_value ?? metrics.account_value`.

## Details disclosure

`<details>` + `<summary>` labelled **Details** with a chevron that rotates when
open. It holds First seen / Last seen / Last trade / Source (2 columns mobile,
4 desktop), reusing the pre-existing keys.

Behaviour:

- Client render starts closed (`useState(false)`) so SSR and the first client
  paint match (no hydration mismatch).
- After mount, `matchMedia('(max-width: 1023px)')` sets it open on mobile and
  keeps it in sync with viewport changes (`change` listener, cleaned up on
  unmount). Desktop stays closed until the user opens it.
- The `<summary>` remains keyboard operable; no extra JS toggle handler.
- `window.matchMedia` is feature-detected so non-browser test environments do
  not crash.

## Wallet tabs ledger (Approach A)

The tab area is one card (`bg-surface border-border-subtle rounded-xl border
overflow-hidden`). The tab strip is the card header with a bottom border:
`flex gap-1 overflow-x-auto border-b border-border-subtle px-2 sm:px-3`.

- Active tab: 2px `--primary` underline (`relative -mb-px border-b-2`) plus
  foreground text; inactive tabs are `border-transparent` + muted text. The
  Positions count badge is kept.
- Panel content is flush under the header. Tables use the shared `Table` with
  `containerClassName="rounded-none border-0 bg-transparent"`; toolbars/meta
  rows use `border-b border-border-subtle px-3 py-2`; non-table states and the
  Performance chart use `p-3 sm:p-4`. No nested card borders or shadows.
- Tabs: `positions (badge)`, `balances`, `orders`, `fills`, `trades`,
  `performance`. `?tab=` URL state and `wallet-tab-*` / `wallet-panel-*` ids are
  unchanged; removed `?tab=` values fall back to Positions.
- Balances shows only the spot token table (Coin | Token | Total | Hold |
  Value (USD) | Entry ntl) with loading, error + retry and empty states. Perp
  cards, totals and the status/as-of line are gone.

## Responsive rules

| Breakpoint | Statement header                                                                                  | Performance strip          | Positions                  |
| ---------- | ------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------- |
| < 1024px   | single column; hero left-aligned; 2×2 balance grid; details open                                  | period + metrics wrap      | table scrolls horizontally |
| >= 1024px  | `grid-cols-[minmax(0,1fr)_auto] gap-6`; hero right-aligned; balance row 4 columns with `divide-x` | single row, metrics inline | table scrolls horizontally |

The page is a single full-width column: statement header, then the performance
strip and wallet tabs. The Recent Activity sidebar was removed (2026-12-08), so
there is no right rail; the statement status line no longer shows a
LIVE/RECONNECTING badge (`Last updated` still renders).

## De-duplication map (removed values)

| Value                                 | Before                                | After                                                                              |
| ------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------- |
| Account value                         | stat card + positions summary card    | statement hero shows **Spot total**                                                |
| Total notional                        | stat card + positions summary card    | balance row only                                                                   |
| Total margin                          | stat card + positions summary card    | balance row only                                                                   |
| Available margin                      | stat card                             | right column under uPnL                                                            |
| uPnL                                  | stat card                             | right column under hero                                                            |
| ROI / WR / Vol / Trades / PF / Max DD | stat cards                            | performance strip (single row)                                                     |
| Ready / as-of                         | identity card + positions status line | statement status line; positions only shows `Error` when `data_status === 'error'` |

The Recent Activity sidebar and its WS feed hook were removed (2026-12-08).

## Wallet action

The header's wallet action is a labeled outline button (not icon-only): variant
`outline`, default size, `shrink-0`, rendered in the identity row after the
name/address block. It shows a `UserPlusIcon` (`size-4`, `aria-hidden`) followed
by the `addToGroup` label text, and triggers `onAdd`. Accessible name is the
visible `Add to group` text (no separate `aria-label`).

## Test list

Unit (`vitest`):

- `tests/unit/components/wallet-statement-header.test.tsx`
  - spot total hero, spot available subline, no Perp line
  - available margin = spot available, uPnL sum (positive, negative, mixed)
  - margin usage percentage and account leverage from summary account value
  - null summary/positions → `—`
  - details closed when `matchMedia('(max-width: 1023px)')` is false, open when true
  - add button calls `onAdd`; status line shows Ready / Error / Partial
- `tests/unit/components/wallet-performance-strip.test.tsx`
  - period buttons render with `aria-pressed`, click calls `onPeriodChange`
  - six metric values render; null metrics → `—`
- `tests/unit/components/positions-section.test.tsx`
  - position rows; no `Open Positions` heading or context line
  - no Account value / Total notional / Total margin inside positions
  - error status only when `data_status === 'error'`; TP/SL and sorting kept
- `tests/unit/components/wallet-tabs.test.tsx`
  - six tabs in order; `Positions` tab shows the open-position count badge
  - tablist + flush table inside `#wallet-tabs`; removed tab ids fall back
- `tests/unit/components/trader-detail-page.test.tsx`
  - one Spot total on the page, one Total notional, statement header,
    performance strip, period refetch

E2E (`tests/e2e/trader-detail.spec.ts`):

- Spot total visible exactly once
- Details toggles: click closes/opens `First seen`
- period buttons visible in the main column
- Positions tab shows the open-position count badge

## Typography scale v2

| Token / size | Weight        | Color                | Usage                                                   |
| ------------ | ------------- | -------------------- | ------------------------------------------------------- |
| ext-[40px]   | font-semibold | foreground           | Hero spot total                                         |
| ext-xl       | ont-semibold  | foreground           | BalanceItem value, uPnL value, available margin value   |
| ext-lg       | ont-semibold  | foreground           | Performance strip value                                 |
| ext-[13px]   | ont-medium    | ext-label (#a6b7ae)  | Labels: BalanceItem, spot total, uPnL, available margin |
| ext-xs       | ont-medium    | ext-label (#a6b7ae)  | Performance strip label                                 |
| ext-xs       | —             | ext-muted-foreground | Status line and details summary (metadata, stays quiet) |

Contrast note: label color #a6b7ae on card background #121714 is ≈ 8.7:1, exceeding WCAG AA for small text.

## RSC conversion

The wallet detail page (src/app/[locale]/(protected)/traders/[address]/page.tsx) is now an async Server Component. It reads ddress from params and period from searchParams, then attempts server-side fetches to GET /v1/traders/{wallet}?period=...&sync=1 and GET /v1/traders/{wallet}/performance?period=...&mode=perps&sync=1&series_only=true using API_INTERNAL_URL (fallback NEXT_PUBLIC_API_URL, then http://localhost:8080). On failure it renders the client fallback _components/client-detail-page.tsx which preserves the previous client-side behavior. On success it seeds the client islands with initialDetail/initialPerformance via useTraderDetail's initialData. Auth is handled by the protected layout; no auth logic lives in the server component.
