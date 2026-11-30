Implement FE admin console Phase 1 per contract:
D:\Code projects\go_be_arbitrage\plans\admin-console\contract.md (v1.0)
Mirror: D:\Code projects\FE_arbitrage\plans\admin-console\contract.md

Scope:

- Add /[locale]/admin route group and admin shell.
- Admin login email/password, role guard, no admin nav for non-admin.
- Admin API client/base for admin listener.
- Overview page using health + realtime status + config summary.
- Config page one page with 3 sections and one Save.
- Shared admin primitives: PageHeader, StatusBadge, DataTable, EmptyState, ErrorState, ConfirmDialog.
- vi/en messages.
- Tests: auth guard, 403, config validation/save, type-check.

Constraints:

- FE repo only.
- Do not edit BE repo or contract.
- Do not commit or push.
- Run pnpm type-check and targeted tests.
- Report impl checkpoint.
