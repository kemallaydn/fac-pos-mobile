# POS-REF-001 | Terminal-scope notices for Kasa and Fiyat Gör

Date: 2026-12-03 (UTC) | State: STARTED
Repo: kemallaydn/fac-pos-mobile
Branch: fix/pos-ref-001-terminal-notice-epoch-20261203
Start main: `56dab111ea8541857cd502f359da7ee91f61432a`
Backend main: `b177407a34a96a1dee88294677714865698de57e`
At start: 0 open PRs in either repo. Latest main mobile JS run #46983172022 SUCCESS and source contracts run #46983172020 SUCCESS, backend full run #46974415390 SUCCESS. These are baseline-only and do NOT validate this new branch.
Related open issue: [POS-REF-001 #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177). Companion mobile multi-source epic #327 remains OPEN.

## Source finding / goal

The shared `useTerminalScopeIdentity` and eligible terminal list already revoke stale server lists during render, including old origin A -> B -> A. However both `CatalogPanel` and `PriceLookupPanel` hold their operator-facing terminal/identity notices as unscoped `useState<string>`; unlike the list and price-lookup found record, the text can render under a newly selected session/store/origin before passive effect cleanup. This is a UI error/denial provenance bug, not a demonstrated cross-tenant HTTP read.

Goal: introduce a small shared scope-tagged notice state boundary and use it in both read-only screens, preserving existing testIDs/messages/actions. Old native callbacks must not overwrite/clear a newer scope's notice; A -> B -> A creates a new epoch. Keep real payment/quote/fiscal/terminal SDK disabled.

## START baseline

- GitHub connector write permission verified; no local checkout is assumed.
- Existing terminal scope hooks, screen logic, main CI and issue #177 inspected.
- Expected files: `src/features/terminal/useTerminalScopedNotice.ts`, `src/features/catalog/CatalogPanel.tsx`, `src/features/price-lookup/PriceLookupPanel.tsx`, matching hook tests, targeted documentation and `PROJECT_STATUS.md`.
- No real Android/HID/TalkBack/device/provider/fiscal/PSP/staging acceptance. No price, stock, new API, permission, token or checkout changes.
- First next action: implement scope-tagged messages and repeatable A -> B -> A tests; require exact PR-head JS, TS/ESLint/Jest and Source Contracts CI before any merge.

## CHECKPOINT

Work not yet committed beyond this START record.

## Checkpoint 2026-12-03
- Shared notice hook committed `d6a2b65c537e1e0c0f57ad5e1ba7b7a9cbc96eca`.
- Kasa and Fiyat Gör integrations committed `768cf88bc05671e4473964c1af223e9e5ecd3f20`.
- A-B-A/logout regression test committed `f37a6f31f20be5aeedba7baa76716b607720bf84`.
- Local tests NOT RUN. Require exact-head PR CI before merge; #177 remains OPEN for real Android/staging/device acceptance.
