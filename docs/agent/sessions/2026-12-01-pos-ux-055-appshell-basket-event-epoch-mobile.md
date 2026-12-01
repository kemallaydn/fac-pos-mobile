# POS-UX-055 | AppShell basket native callback scope

## STARTED 2026-12-01 (GitHub-connected assistant)
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/317; partial legacy basket #90 remains OPEN.
- Verified mobile `main` `f0addaa980fbca391c70bc05c9c852a335718c11`; main JS #46643647597 SUCCESS 606/606 Jest; Source Contracts #46643647386 SUCCESS. Mobile open PRs zero.
- Backend `main` `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; backend CI #46271050548 SUCCESS, open backend PRs zero.
- Branch `fix/pos-ux-055-appshell-basket-epoch` from exact mobile main. GitHub connector only: no local checkout/uncommitted work inspected. Root AGENTS/AI_HANDOFF/SESSION_STATE/session protocol and project docs reviewed.
- Source-observed risk: AppShell `basket-undo-last`, and child `CatalogPanel` add/batch-add/quantity/clear/restore callbacks directly dispatch actions into the same basket reducer even when a retained callback belonged to an earlier session/store/route. Reducer `reset` itself cannot block a stale native callback after a NEW session has new history. Catalog has its own guards but AppShell needs a last defense.
- Scope: live `session`, captured access-token *value*, current verified merchant/store IDs, `baseUrl` and active route. Revoke old handlers synchronously on auth/logout/store switch and navigation away before React repaint; no render updates should re-authorize an older callback. Equivalent reselect of same store retains undo. Normal valid basket edit/add/undo and scanner/basket tests remain.
- Tests: `__tests__/PosBasketUndoShell.test.tsx` with retained callbacks over logout/new login and route change; store switch if test mock permits, no new financial status.
- No backend, SDK, price, stock, VAT, payment/PSP, fiscal, authorized hardware, staging or release changes. Physical Android, scanner, TalkBack/200%-font, provider certification NOT RUN. LEG #90 stays OPEN.
- Local TS/ESLint/Jest NOT RUN. Merge gate: exact CURRENT PR HEAD JS/TS/ESLint/full Jest/HTTPS and Source Contracts both completed SUCCESS; clean expected-SHA squash. Do not change 4 GiB disk preflight.

## NEXT
1. Implement AppShell basket handler fence; add current and retained-callback regressions.
2. Update architecture/status and this checkpoint; open small PR.
3. Confirm exact PR SHA CI, fix failures before squash; revalidate main CI and record legacy gating.

## CHECKPOINT 2026-12-01 | IN_PROGRESS before PR
- Source `src/app/PosAppShell.tsx` commit `481f35dc2f5b630fe1e8d7225e2ed785e074aa60`: render-time basket scope token/store/origin/route fence; direct native callback dispatches replaced with guarded dispatch; immediate scope revocation on login/logout/expiry/store change/navigation; undo requires current `previous` identity.
- Test `__tests__/PosBasketUndoShell.test.tsx` commits `5bd4087833c837e14f6a7cdeda493b1dc726ca54` and `d87e8f1ebf62c093f680c14b81b9ba7f71da6c1f`: mock second authorized store and mock `batch-add` native handler; 4 tests cover old add/batch/quantity/clear/restore/undo across login, store, route, prior undo history and wall-clock JWT expiry.
- Architecture note `docs/architecture/POS_UX_055_BASKET_NATIVE_EVENT_SCOPE.md` commit `81348e17a91d83015a89b432275de0a61093599e` and status `PROJECT_STATUS.md` commit `1899e3fa6558737e39447714a00d646b42e3c8a4`.
- LOCAL TypeScript/ESLint/Jest NOT RUN; tests have not been declared PASS. No backend/device/payment/fiscal changes; physical Android/scanner/200%-font/TalkBack/provider staging NOT RUN.
- NEXT: open PR #317; inspect exact-head JavaScript and Source Contracts workflows. Repair failures without weakening dispatch gate. Merge only both green and clean with expected head SHA. Leave LEG-026 #90 OPEN.

## CHECKPOINT 2026-12-01 | IN_PROGRESS live role downgrade
- Added live `visiblePosRoutes(session, selectedStore).includes('operations')` check to guarded basket dispatch, commit `0b1ebfc12796a07dafb7aa32f72107e56e6b30da`; this covers an in-place CASHIER -> AUDITOR context mutation even before React can hide Kasa.
- Added role-downgrade native callback regression and fake session context mutator in `__tests__/PosBasketUndoShell.test.tsx`, commit `6b82df9accc76eb24074ee323c4b046e913151ce`. Source remains finance/SDK-free; tests still NOT RUN locally.
- PR #318 initial CI on former head `edbd9ab1086e2b1f8f2ad5fd053e0edfa13cfd63` was queued; this new HEAD invalidates those results. Inspect only new exact HEAD workflows for eventual merge.
