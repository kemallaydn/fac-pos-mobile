# POS-ARCH-003 M2 | Mobile merchant INTERNAL product list

## STARTED 2026-12-01T15:01:29.914Z
- Agent GitHub connector. Mobile `kemallaydn/fac-pos-mobile` main verified `fba1d51d15de90615f660eed585b0795cc4767d2`, branch `feat/pos-arch-003-m2-internal-catalog-list`, no mobile open PR before this task. Backend main `18b38efb154fe95ffce2217f6abe1dab18335076`.
- Scoped [mobile issue #330](https://github.com/kemallaydn/fac-pos-mobile/issues/330), parent mobile epic #327 remains OPEN. Backend B1.3 [issue #183](https://github.com/kemallaydn/fac-pos-backend/issues/183), [PR #184](https://github.com/kemallaydn/fac-pos-backend/pull/184) exact head `c855b48e0d3ea18911bb1799ec3cb0fdc8b335a8`, Java25/Postgres CI #46673994517 IN_PROGRESS at START; backend must merge before M2 acceptance.
- Read root AGENTS/AI_HANDOFF/SESSION_STATE/session protocol and multi-source mobile ADR; inspected existing B1.2/M1 owner/manager product form, PosApiClient typed no-store, AppShell verified role/store and jest screen patterns. Frozen legacy repo untouched.
- Scope: strict typed authenticated read-only `GET /api/v1/internal-catalog/products` bounded 0..1000 pages, 1..50 limit, default 20. No money, stock, VAT, unit, provider/source, checkout or native device. Add voluntary OWNER/MANAGER-only list with refresh/more, full verified store scope, session epoch/host/A→B→A and app-background revocation, duplicate page fail-closed.
- Local npm/JS/TS/Jest NOT RUN; exact mobile PR-head TypeScript/ESLint/Jest/HTTPS + Source Contracts SUCCESS required; backend PR #184 SUCCESS+merge required before SHA-locked mobile merge.

## CHECKPOINTS
